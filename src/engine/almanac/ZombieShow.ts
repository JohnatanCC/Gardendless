import { Group, Vector3 } from 'three';
import { clamp, damp, smoothstep } from '@/core/math';
import { dice } from '@/core/random';
import { newZombie } from '@/domain/battle/Battle';
import { trainingHit, trickOf, type Ammo, type HitResult } from '@/domain/battle/training';
import type {
  Boss,
  BossAct,
  BossPhase,
  Rider,
  ZombieInBattle,
  ZombieStats,
} from '@/domain/battle/types';
import { createFighter, type Fighter, type FighterLook } from '../battle/fighter';
import { ZombieActor } from '../battle/ZombieActor';
import type { Frame } from '../frame';
import type { GardenWorld } from '../world/GardenWorld';
import { createBrain, TrainingShot } from './props';
import { Turntable } from './Turntable';

/** O meio dos dois quadrados do cenário, que é o meio do mundo. */
const HOME = 0.5;
/** O chefão é contado pela frente do corpo. */
const BOSS_HOME = HOME - 0.75;
const SOIL = ['#4a3350', '#5d4260', '#372640', '#6f5170'];
const BRAINS = ['#f59ab0', '#dd7590', '#ffc2cf'];
const RISE_TIME = 1.25;
/** Fundo o bastante para esconder o gigante. */
const GRAVE_DEPTH = 2.6;
const PEA_COLORS = ['#a8d858', '#7fbf3f', '#d9f29a'];

/** O zumbi escolhido no almanaque: sai da cova, mostra o que sabe fazer, leva tiros, cai e sai de novo. */
export class ZombieShow {
  readonly object = new Group();
  readonly turntable = new Turntable(0, 0);
  /** Sobe e desce com a cova. */
  private readonly lift = new Group();
  private readonly brain = createBrain();
  private cast: { stats: ZombieStats; look: FighterLook } | null = null;
  private zombie: ZombieInBattle | null = null;
  private actor: Fighter | null = null;
  private rising = 0;
  private nextDirt = 0;
  private scene = 0;
  private clock = 0;
  private busyUntil = 0;
  private brainSize = 0;
  /** Quem o gigante já lançou: voa, cai e sai de cena. */
  private thrown: { zombie: ZombieInBattle; actor: ZombieActor } | null = null;

  constructor(private readonly world: GardenWorld) {
    this.turntable.put(this.lift);
    this.brain.visible = false;
    this.object.add(this.turntable.object, this.brain);
  }

  present(stats: ZombieStats, look: FighterLook) {
    this.cast = { stats, look };
    this.turntable.face();
    this.raise();
    return () => {
      this.scene++;
      this.cast = null;
      this.bury();
    };
  }

  get isBusy() {
    return !this.zombie || this.zombie.health <= 0 || this.clock < this.busyUntil;
  }

  /** Atira. As defesas dele valem aqui como na batalha. */
  shoot(ammo: Ammo) {
    if (this.isBusy) return;
    const high = ammo === 'thorn' && this.zombie!.flying;
    const size = this.cast!.stats.tooBig ? 1.15 : 0.72;
    const y = high ? 1.95 : this.zombie!.flying ? 0.16 : size;
    const door = this.zombie!.stats.shield && ammo === 'pea';
    const to = new Vector3(door ? -0.55 : -0.2, y, 0.05);
    this.world.audio.play('dispara-ervilha/shoot', { pan: -0.7 });
    this.world.projectiles.launch(
      new TrainingShot(ammo, new Vector3(-4.6, y, 0.05), to, () => this.land(ammo, to)),
    );
  }

  /** O truque de cada um. */
  trick() {
    const { zombie, actor } = this;
    if (this.isBusy || !zombie || !actor) return;
    const { stats } = zombie;
    this.turntable.face();
    if (!(actor instanceof ZombieActor)) return this.spin(zombie, stats.boss!);
    switch (trickOf(stats)) {
      case 'rally':
        zombie.boost = stats.rally!;
        this.world.sound('wave');
        this.after(3.2, () => (zombie.boost = null));
        return this.busy(3.2);
      case 'hat':
        zombie.health = Math.min(zombie.health, stats.hat!.breaksAt);
        actor.hurt();
        this.report('hurt');
        return this.busy(0.5);
      case 'door':
        for (const at of [0, 0.3, 0.6]) this.after(at, () => this.shoot('pea'));
        return;
      case 'balloon':
        return this.shoot('thorn');
      case 'vault':
        return this.vault(zombie, actor, stats.vault!.time);
      case 'smash':
        actor.smash();
        zombie.resting = stats.smash!.windup + stats.smash!.rest;
        this.after(stats.smash!.windup, () => actor.land(new Vector3(-1.05, 0.05, 0.35)));
        this.after(zombie.resting, () => (zombie.resting = 0));
        return this.busy(zombie.resting + 0.2);
      case 'bite':
        return this.snack(zombie);
    }
  }

  update(frame: Frame) {
    const { dt } = frame;
    this.clock += dt;
    this.turntable.update(dt);
    this.updateRise(dt);
    const { brain, zombie } = this;
    if (zombie?.jump) this.updateJump(zombie, dt);
    if (zombie?.act) this.updateAct(zombie, zombie.act, dt);
    const size = Math.max(0.001, damp(brain.scale.x, this.brainSize, 12, dt));
    brain.scale.setScalar(size);
    brain.visible = size > 0.05;
    brain.rotation.y = Math.sin(this.clock * 2) * 0.3;
    if (this.thrown) this.updateThrown(this.thrown, frame);
    if (!this.actor || this.actor.update(frame)) return;
    // terminou de sumir: a cova não segura ninguém por muito tempo
    this.bury();
    this.after(0.35, () => this.raise());
  }

  // ---------- cova

  private raise() {
    const { cast } = this;
    if (!cast) return;
    this.scene++;
    this.bury();
    this.zombie = newZombie('almanaque', cast.stats, {
      row: 0,
      x: cast.stats.boss ? BOSS_HOME : HOME,
    });
    this.actor = createFighter(this.world, this.zombie, cast.look, { waiting: true });
    this.lift.add(this.actor.root);
    this.lift.position.y = -GRAVE_DEPTH;
    this.rising = RISE_TIME;
    this.nextDirt = 0;
    this.busy(this.world.calm ? 0.1 : RISE_TIME + 0.15);
    this.world.sound('dig');
    this.after(0.7, () => this.world.sound('groan'));
  }

  private bury() {
    this.brainSize = 0;
    this.busyUntil = 0;
    this.actor?.dispose();
    this.actor?.root.removeFromParent();
    this.actor = this.zombie = null;
    this.clearThrown();
  }

  private clearThrown() {
    this.thrown?.actor.dispose();
    this.thrown?.actor.root.removeFromParent();
    this.thrown = null;
  }

  /** Sobe aos trancos, jogando terra para os lados. */
  private updateRise(dt: number) {
    if (this.rising <= 0) return;
    this.rising = this.world.calm ? 0 : Math.max(0, this.rising - dt);
    const k = 1 - this.rising / RISE_TIME;
    const pull = k + Math.sin(k * Math.PI * 6) * 0.035;
    this.lift.position.y = -GRAVE_DEPTH * (1 - smoothstep(clamp(pull, 0, 1), 0, 1));
    this.lift.rotation.z = Math.sin(k * Math.PI * 7) * 0.05 * (1 - k);
    this.nextDirt -= dt;
    if (this.nextDirt > 0 || k > 0.85) return;
    this.nextDirt = 0.11;
    const at = new Vector3(dice.range(-0.35, 0.35), 0.08, dice.range(0, 0.35));
    this.world.particles.burst(at, { colors: SOIL, count: 7, speed: 1.7, lift: 3, size: 0.085 });
  }

  // ---------- tiros

  /** O tiro chegou. Devolve `true` se ele passou direto. */
  private land(ammo: Ammo, at: Vector3) {
    const { zombie, actor, world } = this;
    if (!zombie || !actor) return true;
    const result = trainingHit(zombie, ammo);
    if (result === 'missed') {
      if (zombie.flying) this.report(result);
      return true;
    }
    const isWalker = actor instanceof ZombieActor;
    if (result === 'popped') {
      if (isWalker) actor.pop();
      this.busy(1);
    } else if (result === 'blocked') {
      if (isWalker) actor.block();
    } else {
      actor.hurt();
      world.audio.play('dispara-ervilha/hit', {});
    }
    if (ammo === 'pea') {
      const count = world.calm ? 2 : 10;
      world.particles.burst(at, { colors: PEA_COLORS, count, speed: 1.3, lift: 1.8, size: 0.045 });
    }
    if (result === 'died') {
      actor.fall();
      world.sound('fall', actor.root.position);
    }
    this.report(result);
    const { rider } = zombie.stats;
    if (isWalker && rider && zombie.hasRider && result === 'hurt') {
      if (zombie.health <= zombie.stats.health * rider.below) this.throwRider(zombie, actor, rider);
    }
    return false;
  }

  private report(result: HitResult) {
    this.world.events.emit('training', { result });
  }

  // ---------- truques

  private vault(zombie: ZombieInBattle, actor: ZombieActor, time: number) {
    if (!zombie.hasPole) return;
    // toma distância, corre, salta e só depois volta para a cova
    zombie.jump = null;
    const start = HOME + 0.75;
    for (let i = 1; i <= 10; i++) this.after(i * 0.04, () => (zombie.x = HOME + i * 0.075));
    this.after(0.6, () => {
      actor.vault();
      zombie.jump = { from: start, to: HOME - 0.75, time, clock: 0 };
    });
    this.after(0.6 + time, () => {
      zombie.hasPole = false;
      this.world.sound('fall');
    });
    this.after(time + 2, () => this.raise());
    this.busy(time + 2);
  }

  /** Ferido, o gigante lança o zumbinho, que voa para fora da página. */
  private throwRider(zombie: ZombieInBattle, actor: ZombieActor, rider: Rider) {
    const { look } = this.cast!;
    const small = 'shell' in look ? undefined : look.rider;
    if (!small) return;
    this.turntable.face();
    zombie.throwIn = rider.windup;
    actor.throwRider();
    this.after(rider.windup, () => {
      Object.assign(zombie, { throwIn: null, hasRider: false });
      const flying = newZombie('lancado', small.stats, { row: 0, x: zombie.x });
      flying.jump = { from: zombie.x, to: zombie.x - rider.ahead, time: rider.flight, clock: 0 };
      this.thrown = { zombie: flying, actor: new ZombieActor(this.world, flying, small.look) };
      this.object.add(this.thrown.actor.root);
      this.thrown.actor.flyFrom(actor.letGo());
    });
    this.after(rider.windup + rider.flight + 1.1, () => this.thrown?.actor.fall());
    this.busy(rider.windup + rider.flight);
  }

  private updateThrown(
    { zombie, actor }: { zombie: ZombieInBattle; actor: ZombieActor },
    frame: Frame,
  ) {
    this.updateJump(zombie, frame.dt);
    if (!actor.update(frame)) this.clearThrown();
  }

  private updateJump(zombie: ZombieInBattle, dt: number) {
    const { jump } = zombie;
    if (!jump) return;
    jump.clock += dt;
    const k = Math.min(1, jump.clock / jump.time);
    zombie.x = jump.from + (jump.to - jump.from) * k;
    if (k >= 1) zombie.jump = null;
  }

  /** Um cérebro aparece na frente dele, e some em quatro mordidas. */
  private snack(zombie: ZombieInBattle) {
    const { look } = this.cast!;
    const height = !('shell' in look) && look.body.leg < 0.2 ? 0.62 : 0.98;
    this.brain.position.set(-0.5, height, 0.3);
    this.brainSize = 1;
    this.after(0.35, () => (zombie.eating = 'cerebro'));
    for (let i = 1; i <= 4; i++) {
      this.after(0.35 + i * 0.5, () => {
        this.brainSize = 1 - i * 0.25;
        this.world.sound('bite');
        this.world.particles.burst(this.brain.position, {
          colors: BRAINS,
          count: this.world.calm ? 1 : 6,
          speed: 1,
          lift: 1.6,
          size: 0.05,
        });
      });
    }
    this.after(2.5, () => (zombie.eating = null));
    this.busy(2.8);
  }

  /** O giro do chefão, do esconder ao pousar, sem nada na frente para esmagar. */
  private spin(zombie: ZombieInBattle, { spin }: Boss) {
    const home = zombie.x;
    const far = home - 0.9;
    const steps: [phase: BossPhase, time: number, from: number, to: number, sound?: string][] = [
      ['hide', spin.hide, home, home, 'boss-hide'],
      ['rev', spin.windup, home, home, 'boss-spin'],
      ['dash', 0.16, home, far],
      ['hop', spin.hop, far, home, 'boss-splat'],
      ['emerge', spin.rest, home, home, 'boss-land'],
    ];
    let at = 0;
    for (const [phase, time, from, to, sound] of steps) {
      this.after(at, () => {
        zombie.act = { phase, clock: 0, time, from, to };
        if (sound) this.world.sound(sound);
      });
      at += time;
    }
    this.after(at, () => (zombie.act = null));
    this.busy(at);
  }

  private updateAct(zombie: ZombieInBattle, act: BossAct, dt: number) {
    act.clock += dt;
    zombie.x = act.from + (act.to - act.from) * Math.min(1, act.clock / act.time);
  }

  private busy(seconds: number) {
    this.busyUntil = this.clock + seconds;
  }

  private after(seconds: number, run: () => void) {
    const { scene } = this;
    this.world.scheduler.after(seconds, () => scene === this.scene && run());
  }
}
