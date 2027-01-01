import {
  Color,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  Vector3,
  type MeshToonMaterial,
} from 'three';
import { damp, keyframes, smoothstep, TAU } from '@/core/math';
import { dice } from '@/core/random';
import { paceOf, strideOf } from '@/domain/battle/Battle';
import type { DeathCause, HatKind, ZombieInBattle } from '@/domain/battle/types';
import { cellCenter } from '@/domain/grid';
import type { Frame } from '../frame';
import { THIN_INK } from '../render/ink';
import { characterToon } from '../render/toon';
import type { GardenWorld } from '../world/GardenWorld';
import { deathBy, type Death } from './deaths';
import { LoosePart } from './LoosePart';
import { HAT_PAINT, HAT_SHARDS, HAT_TILT, hatShape } from './hats';
import { createDoor } from './screenDoor';
import { FROST, IceBlock, shatterIce } from './IceBlock';
import { createFlag, FLAG_CENTER } from './rallyFlag';
import { BackRider } from './BackRider';
import { addThrow, poseThrown } from './riderPose';
import { addSmash } from './smashPose';
import { poseVault, RELEASE } from './vaultPose';
import type { ZombieBody } from './zombieBody';
import { ZombieRig, type ZombieLook } from './ZombieRig';
import { SOUL_TIME, ZombieSoul } from './ZombieSoul';

const GULP_TIME = 0.16;
/** Segundos até o corpo começar a sumir e até ele sair de cena. */
const DEATH_TIME: Record<Death, { sink: number; gone: number }> = {
  knees: { sink: 2, gone: 2.4 },
  back: { sink: 1.7, gone: 2.1 },
  soul: { sink: 1.8, gone: SOUL_TIME },
  ash: { sink: 0.8, gone: 1.35 },
  swept: { sink: 2, gone: 2.4 },
};
const ASH = ['#3a302c', '#1f1917', '#5c5049'];
const CHARRED = '#75665d';
/** O voo de quem é pego pelo cortador: segundos, distância, altura e o meio do corpo, em volta de onde gira. */
const SWEPT = { time: 0.75, far: 1.7, high: 1.25, middle: 0.75 };
const SCRAPS = ['#6b4220', '#9db08e', '#e6dfc9'];
const DUST = ['#8a6a43', '#b89a6a', '#7fb957'];
const RUBBER = ['#dc1a1e', '#f04a44', '#a80f14'];
/** A porta vira para a câmera mais do que ele, para aparecer inteira. */
const DOOR_TURN = MathUtils.degToRad(24);
const DOOR_TILT = -0.07;
/** Quanto se ergue o braço de quem carrega a bandeira ou a porta, em radianos. */
const CARRY = { arm: 0.75, hand: 0.55 };
/** A cor dele inteiro congelado e quanto dela fica enquanto está só lento. */
const ICY = new Color('#62c4ee');
const WARM = new Color('#ffffff');
const CHILLED = 0.5;
const RAGE = new MeshBasicMaterial({ color: '#ff3b2e' });
/** Altura do meio do corpo em um zumbi de tamanho 1. */
const CHEST = 0.72;
/** Segundos que ele leva para cair do balão e para se recompor. */
const DROP_TIME = 0.32;
const LANDING_TIME = 0.5;
/** Quem corre com a vara dá passos mais rápidos do que a distância pede, feito desenho animado. */
const RUN = 1.9;
/** Quase nada: um osso com escala zero estraga as contas da luz. */
const GONE = 1e-4;

type State = 'alive' | 'dying' | 'gulped';

/** O corpo de um zumbi. Onde ele está e quanto aguenta vêm sempre das regras da batalha. */
export class ZombieActor {
  readonly root = new Group();
  /** Onde caem os pedaços e por onde a alma sobe: inclinado como ele, mas parado no lugar. */
  private readonly field = new Group();
  private readonly rig: ZombieRig;
  private readonly material: MeshToonMaterial;
  private readonly z: number;
  private readonly body: ZombieBody;
  private readonly size: number;
  /** Cada zumbi tem um jeito de andar um pouco diferente. */
  private readonly manner = { tilt: dice.range(-0.08, 0.08), sway: dice.range(0.8, 1.25) };
  private readonly loose: LoosePart[] = [];
  private state: State = 'alive';
  private death: Death = 'back';
  /** Onde estava quando caiu. */
  private fellAt = 0;
  /** Já bateu no chão ou já se desfez, conforme a queda. */
  private hasLanded = false;
  private soul: ZombieSoul | null = null;
  private clock = 0;
  private walk = dice.range(0, 6);
  /** 0 = andando, 1 = comendo. */
  private hunger = 0;
  /** 1 = parado para bater ou descansando do golpe. */
  private still = 0;
  /** Para que lado ele tombou: -1 para a frente, 1 para trás. A sombra vai junto. */
  private toppled = 0;
  private flash = 0;
  /** Tranco para trás de cada golpe. */
  private recoil = 0;
  /** Quanto o balão está amassado, de 1 a 0. */
  private dent = 0;
  private hasArm = true;
  /** Segundos desde que começou a erguer o tronco. */
  private smashing: number | null = null;
  /** Quem ele leva nas costas, e os segundos desde que parou para lançá-lo. */
  private rider: BackRider | null = null;
  private throwing: number | null = null;
  /** De onde foi lançado, a partir dos próprios pés, enquanto está no ar. */
  private thrownFrom: Vector3 | null = null;
  /** Segundos desde que o balão estourou. */
  private falling: number | null = null;
  /** A vara ainda está na mão. */
  private hasPole: boolean;
  /** 1 = o braço que segurava a vara já desceu. */
  private relaxed = 0;
  /** 1 = já se endireitou depois de cair do balão. */
  private upright = 0;
  /** 1 = fortalecido por uma bandeira. */
  private boost = 0;
  /** 1 = congelado, com a cor do gelo. */
  private cold = 0;
  /** O gelo que prende os pés, até quebrar. */
  private ice: IceBlock | null = null;
  /** A bandeira na mão de quem fortalece os outros. */
  private flag: Group | null = null;
  /** A porta que ele empurra na frente e o tremor de cada tiro que ela segura. */
  private door: Group | null = null;
  private knock = 0;
  /** O que ele usa na cabeça, enquanto não quebra. */
  private hat: Group | null = null;
  private nextSpark = 0;
  private nextFlake = 0;
  private nextGroan = dice.range(1, 6);
  private mouth: (() => Vector3) | null = null;

  constructor(
    private readonly world: GardenWorld,
    private readonly zombie: ZombieInBattle,
    private readonly look: ZombieLook,
    /** `waiting`: à mostra antes da fase, balançando no lugar. */
    private readonly options: { waiting?: boolean } = {},
  ) {
    this.body = look.body;
    this.size = look.body.size ?? 1;
    this.material = characterToon({ map: look.painting });
    this.rig = new ZombieRig(look, this.material);
    this.hasPole = zombie.hasPole && !!this.rig.pole;
    if (zombie.stats.rally) this.flag = this.holdFlag();
    if (zombie.stats.shield) this.door = this.holdDoor();
    if (zombie.stats.hat) this.hat = this.wearHat(zombie.stats.hat.kind);
    if (zombie.hasRider && look.rider && look.body.back) {
      this.rider = new BackRider(look.rider.look, this.rig.bones.torso, look.body.back.seat);
    }
    this.z = cellCenter(world.map.grid, { col: 0, row: zombie.row }).z;
    this.root.add(this.rig.root);
    this.root.rotation.set(-world.lean.angle, this.body.yaw, 0);
    this.root.scale.setScalar(this.size);
    this.field.rotation.x = -world.lean.angle;
    this.follow();
    if (zombie.flying) this.updateFlight(0);
    else this.updateWalk(0);
  }

  /** `soft` é de quem perde vida aos poucos: ele clareia, mas não leva tranco. */
  hurt(soft = false) {
    this.flash = soft ? 0.6 : 1;
    if (!soft) this.recoil = 1;
    const { health, stats } = this.zombie;
    const bodyHealth = stats.hat?.breaksAt ?? stats.health;
    if (this.hat && health <= bodyHealth) this.breakHat(this.hat);
    if (this.hasArm && health <= bodyHealth / 2) this.dropArm();
  }

  /** Começa a erguer o que carrega para esmagar uma planta. */
  smash() {
    this.smashing = 0;
  }

  /** Para e pega quem leva nas costas. */
  throwRider() {
    this.throwing = 0;
    this.world.sound('groan', this.root.position);
  }

  /** Solta quem levava nas costas. Devolve de onde ele saiu, no mundo. */
  letGo() {
    const at = new Vector3();
    this.rider?.root.getWorldPosition(at);
    this.rider?.dispose();
    this.rider = null;
    this.world.sound('vault', this.root.position);
    return at;
  }

  /** Sai voando de um ponto do mundo. Aonde e quando ele cai, as regras dizem. */
  flyFrom(at: Vector3) {
    this.root.updateWorldMatrix(true, false);
    this.thrownFrom = this.root.worldToLocal(at.clone());
    this.updateThrown(0);
  }

  /** Finca a vara no chão e salta. */
  vault() {
    this.world.sound('vault', this.root.position);
  }

  /** O meio da cabeça, para o retrato. */
  faceCenter() {
    this.root.updateWorldMatrix(true, true);
    const [x, y, z] = this.body.loose?.head.center ?? ([0, 0.2, 0] as const);
    return this.rig.bones.head.localToWorld(new Vector3(x, y, z));
  }

  /** Algo pesado bateu no chão: levanta poeira. */
  land(at: Vector3, sound = 'smash') {
    this.world.sound(sound, at);
    this.world.particles.burst(at, {
      colors: DUST,
      count: this.world.calm ? 4 : 18,
      speed: 1.7,
      lift: 1.6,
      size: 0.07,
    });
  }

  /** Um tiro parou na porta. */
  block() {
    this.knock = 1;
    this.world.sound('door', this.root.position);
  }

  /** O balão levou um golpe e aguentou: amassa, treme e volta. */
  dentBalloon() {
    this.dent = 1;
    this.world.sound('dent', this.root.position);
  }

  /** O balão estoura e ele despenca. */
  pop() {
    const { balloon } = this.rig;
    const { flight } = this.body;
    if (!balloon || !flight) return;
    this.falling = 0;
    this.rig.root.updateWorldMatrix(true, false);
    const at = this.rig.root.localToWorld(new Vector3(...flight.balloon));
    const pieces = this.world.calm ? 2 : 8;
    for (const [x, y] of [
      [0, 0],
      [-1, 0.4],
      [1, 0.4],
      [0, -1],
    ]) {
      const from = new Vector3(x, y, 0).multiplyScalar(flight.radius * 0.6).add(at);
      this.world.particles.burst(from, {
        colors: RUBBER,
        count: pieces,
        speed: 2.1,
        lift: 1.3,
        size: 0.075,
      });
    }
    balloon.scale.setScalar(GONE);
    this.world.sound('burst', at);
  }

  /** Cai de um jeito que combina com o que o derrubou. */
  fall(cause: DeathCause = 'hit') {
    const death = deathBy(cause, dice, this.body.deaths);
    this.state = 'dying';
    this.breakIce();
    this.death = death;
    this.clock = 0;
    this.flash = 1;
    if (this.hasPole) this.dropPole();
    if (this.flag) this.dropFlag(this.flag);
    if (this.door) this.dropDoor(this.door);
    if (this.rider && (death === 'back' || death === 'soul')) this.dropRider(this.rider);
    this.fellAt = this.root.position.x;
    if (death === 'soul') this.releaseSoul();
    else if (death === 'ash') this.char();
    else if (death !== 'swept') this.dropHead(death);
  }

  /** Some para dentro da boca de quem o engoliu. */
  gulp(mouth: () => Vector3) {
    this.state = 'gulped';
    this.breakIce();
    this.clock = 0;
    this.mouth = mouth;
  }

  /** Avança a animação. Devolve `false` quando já pode sair de cena. */
  update({ dt: seconds }: Frame) {
    // congelado, ele para no meio do movimento; com frio, faz tudo devagar
    const dt = this.state === 'alive' ? seconds * paceOf(this.zombie) : seconds;
    this.clock += dt;
    this.flash = damp(this.flash, 0, 9, seconds);
    this.recoil = this.ice ? 0 : damp(this.recoil, 0, 8, seconds);
    this.updateBoost(seconds);
    this.updateCold(seconds);
    this.loose.forEach((part) => part.update(seconds));
    if (this.state === 'gulped') return this.updateGulp();
    const shadow = this.body.shadow * this.size;
    const x = this.root.position.x + this.toppled * shadow;
    this.world.shadows.cast(x, this.z, shadow * this.rig.root.scale.x);
    if (this.state === 'dying') return this.updateDeath(dt);
    this.follow();
    if (this.zombie.flying) this.updateFlight(dt);
    else if (this.thrownFrom) this.updateThrown(dt);
    else this.updateWalk(dt);
    if (this.body.pole) this.updateVault(dt);
    if (this.falling !== null) this.updateFall(dt, this.falling);
    this.standUp(dt);
    this.updateGroan(dt);
    return true;
  }

  dispose() {
    this.loose.forEach((part) => part.dispose());
    this.field.removeFromParent();
    this.soul?.dispose();
    this.rider?.dispose();
    this.rig.dispose();
    this.material.dispose();
  }

  private follow() {
    const { x } = cellCenter(this.world.map.grid, { col: this.zombie.x, row: 0 });
    this.world.lean.apply(this.root.position.set(x, 0.02, this.z));
  }

  /** Velocidade do passo, para o pé não escorregar no gramado. */
  private get pace() {
    const speed = strideOf(this.zombie);
    const { leg, stride } = this.body;
    const hurry = this.hasPole ? RUN : 1;
    return (
      (hurry * TAU * speed * this.world.map.grid.tile) / (4 * leg * this.size * Math.sin(stride))
    );
  }

  private updateWalk(dt: number) {
    const { rig, manner, body } = this;
    const { leg, stride } = body;
    const recoil = this.recoil * body.recoil;
    const { bones } = rig;
    const { eating: meal, stats, resting, throwIn } = this.zombie;
    const eating = !!stats.bite && meal !== null;
    const standing = !!stats.smash && (meal !== null || resting > 0 || throwIn !== null);
    const playing = this.world.battle?.rules.status === 'playing';
    this.hunger = damp(this.hunger, eating ? 1 : 0, 7, dt);
    this.still = damp(this.still, standing ? 1 : 0, 7, dt);
    const down = this.falling !== null;
    if (playing && !down) this.walk += dt * (eating ? 12.5 : this.pace * (1 - this.still));
    const waiting = this.options.waiting && !playing;
    if (waiting) this.walk += dt * (eating ? 12.5 : 2.3);
    const { hunger } = this;
    const walking = (1 - hunger) * (1 - 0.8 * this.still) * (waiting ? 0.3 : 1);
    const swing = Math.sin(this.walk);
    const drive = Math.cos(this.walk);

    this.step('left', swing, drive, walking);
    this.step('right', -swing, -drive, walking);
    // o quadril desce o tanto que as pernas abertas encurtam
    rig.root.position.y = -leg * (1 - Math.cos(swing * stride * walking)) - 0.012 * hunger;

    const sway = swing * manner.sway * body.sway * walking;
    bones.hips.rotation.set(0, sway * 0.1, sway * 0.05);
    bones.torso.rotation.set(
      0.14 * hunger + Math.abs(drive) * 0.05 * walking - recoil * 0.16,
      -sway * 0.16,
      sway * 0.07 + manner.tilt,
    );
    // a cabeça pesa: balança atrasada em relação ao corpo
    const late = Math.sin(this.walk - 0.9) * walking * body.sway;
    bones.head.rotation.set(
      0.1 * hunger * swing - recoil * 0.12,
      late * 0.05,
      late * 0.09 - manner.tilt,
    );
    bones.jaw.rotation.x = -body.chew * hunger * (1 + swing) - 0.03 * (1 + late) * walking;

    // braços esticados balançam andando e vão para a frente quando agarra a planta
    const grab = body.grab * hunger;
    // com a bandeira ou a porta, o braço fica erguido o tempo todo
    const loose = { arm: grab, hand: 0 };
    const left = this.door ? CARRY : loose;
    const right = this.door || this.flag ? CARRY : loose;
    const swingArm = this.door ? 0.05 : 0.22;
    bones.leftArm.rotation.set(sway * swingArm - left.arm, 0, 0);
    bones.rightArm.rotation.set(-sway * swingArm - right.arm, 0, 0);
    bones.rightHand.rotation.set(late * 0.12 - swing * 0.18 * hunger - right.hand, 0, 0);
    if (this.hasArm) {
      bones.leftHand.rotation.set(swing * 0.18 * hunger - late * 0.12 - left.hand, 0, 0);
    }
    this.knock = damp(this.knock, 0, 7, dt);
    const rattle = this.knock * Math.sin(this.clock * 42);
    this.door?.rotation.set(
      DOOR_TILT - this.knock * 0.1 - bones.torso.rotation.x,
      DOOR_TURN + rattle * 0.05,
      rattle * 0.04 - bones.torso.rotation.z + late * 0.03,
    );

    rig.root.rotation.x = 0;
    // o mastro fica em pé, com o pano balançando atrasado em relação ao passo
    const { rightArm, rightHand, torso } = bones;
    this.flag?.rotation.set(
      -torso.rotation.x - rightArm.rotation.x - rightHand.rotation.x,
      -body.yaw + late * 0.12,
      late * 0.07,
    );
    const { smash } = stats;
    if (this.smashing !== null && smash) {
      this.smashing += dt;
      if (!addSmash(rig, this.smashing, smash.windup, smash.rest)) this.smashing = null;
    }
    this.updateRider(dt);
  }

  private updateRider(dt: number) {
    const { rider: rules } = this.zombie.stats;
    const { back } = this.body;
    if (!rules || !back) return;
    if (this.throwing !== null) {
      this.throwing += dt;
      if (!addThrow(this.rig, this.throwing, rules.windup)) this.throwing = null;
    }
    const { rightHand } = this.rig.bones;
    const palm = new Vector3(...back.palm);
    this.rider?.update(dt, rightHand, palm, this.throwing, rules.windup);
    this.rider?.material.emissive.copy(this.material.emissive);
  }

  /** Voa do gigante até o chão e, quando chega, amassa e se ajeita como quem cai do balão. */
  private updateThrown(dt: number) {
    const { jump } = this.zombie;
    if (!this.thrownFrom) return;
    if (jump) {
      poseThrown(this.rig, Math.min(1, jump.clock / jump.time), this.thrownFrom, this.clock);
      return;
    }
    this.thrownFrom = null;
    this.falling = DROP_TIME - 1e-3;
    this.updateWalk(dt);
  }

  /** Pendurado pela corda: o corpo balança como um pêndulo, com as pernas e os braços soltos. */
  private updateFlight(dt: number) {
    const { rig, manner, body } = this;
    const { bones, balloon } = rig;
    this.walk += dt * 2.1;
    const swing = Math.sin(this.walk) * manner.sway;
    const late = Math.sin(this.walk - 0.8) * manner.sway;
    const paddle = Math.sin(this.walk * 2.3);
    rig.root.position.y = (body.flight?.height ?? 0) + 0.05 * Math.sin(this.walk * 0.8);
    bones.torso.rotation.set(0.05 * swing, 0.05 * late, 0.04 * swing);
    bones.head.rotation.set(-0.06 * late, 0.08 * late, 0.05 * late);
    bones.jaw.rotation.x = -0.03 * (1 + late);
    // o balão fica quase parado; quem balança embaixo dele é o zumbi
    this.dent = damp(this.dent, 0, 5, dt);
    const squash = this.dent * Math.cos((1 - this.dent) * 14) * 0.24;
    balloon?.scale.set(1 + squash, 1 - squash, 1 + squash);
    balloon?.rotation.set(-0.05 * swing, 0, -0.06 * swing + 0.2 * this.dent);
    bones.hips.rotation.set(0.12 + 0.05 * late, 0, 0);
    for (const side of ['left', 'right'] as const) {
      const way = side === 'left' ? 1 : -1;
      bones[`${side}Thigh`].rotation.x = 0.2 + way * 0.22 * paddle;
      bones[`${side}Shin`].rotation.x = 0.4 - way * 0.18 * paddle;
      bones[`${side}Foot`].rotation.x = 0.35;
      bones[`${side}Arm`].rotation.set(-0.12 + 0.12 * late * way, 0, 0);
      bones[`${side}Hand`].rotation.set(0.1 * late, 0, 0);
    }
  }

  /** Despenca de pernas abertas, amassa no chão e se ajeita para andar. */
  private updateFall(dt: number, clock: number) {
    const { rig, body } = this;
    const { bones } = rig;
    const time = clock + dt;
    const drop = Math.min(1, time / DROP_TIME);
    const landed = time - DROP_TIME;
    if (clock < DROP_TIME && landed >= 0) this.land(this.root.position, 'fall');
    const squash = landed < 0 ? 0 : keyframes(landed, [0, 0.1, LANDING_TIME], [0.35, 1, 0]);
    const panic = 1 - smoothstep(landed, 0, 0.2);
    const flail = Math.sin(time * 34) * panic;
    rig.root.position.y += (body.flight?.height ?? 0) * (1 - drop * drop) - body.kneel * squash;
    for (const side of ['left', 'right'] as const) {
      const way = side === 'left' ? 1 : -1;
      bones[`${side}Arm`].rotation.x += -0.5 * panic + 0.3 * flail * way;
      bones[`${side}Thigh`].rotation.x += -0.75 * squash + 0.35 * flail * way;
      bones[`${side}Shin`].rotation.x += 1.35 * squash + 0.3 * panic;
      bones[`${side}Foot`].rotation.x += -0.6 * squash;
    }
    bones.torso.rotation.x += 0.12 * squash;
    bones.head.rotation.x += 0.2 * squash;
    this.falling = landed < LANDING_TIME ? time : null;
  }

  /** A corrida: tronco para a frente, o braço livre balançando forte e a vara firme, quase sem acompanhar o outro. */
  private run() {
    const { bones, root, pole } = this.rig;
    const moving = this.world.battle?.rules.status === 'playing' ? 1 : 0.35;
    const swing = Math.sin(this.walk) * moving;
    root.position.y += 0.07 * Math.abs(Math.cos(this.walk)) * moving;
    bones.torso.rotation.x += 0.1 * moving;
    bones.leftArm.rotation.x = -0.6 * moving + 0.85 * swing;
    bones.leftHand.rotation.x = -0.3 * moving + 0.3 * swing;
    bones.rightArm.rotation.x = 0.14 * swing;
    bones.rightHand.rotation.x = 0;
    pole?.rotation.set(-0.1 * moving - 0.2 * swing, 0, 0);
  }

  /** Pendurado, ele fica deitado no ar. No chão, o tronco sobe um pouco, e a cabeça e os braços compensam. */
  private standUp(dt: number) {
    const { flight } = this.body;
    if (!flight) return;
    this.upright = damp(this.upright, this.zombie.flying ? 0 : 1, 5, dt);
    const angle = flight.upright * this.upright;
    const { torso, head, leftArm, rightArm } = this.rig.bones;
    torso.rotation.x -= angle;
    head.rotation.x += angle * 0.5;
    leftArm.rotation.x += angle * 0.6;
    rightArm.rotation.x += angle * 0.6;
  }

  /** Segura a vara firme na corrida, salta apoiado nela e, depois de largá-la, baixa o braço. */
  private updateVault(dt: number) {
    const { rig, zombie, body } = this;
    const { bones } = rig;
    const { jump, stats } = zombie;
    this.relaxed = damp(this.relaxed, this.hasPole ? 0 : 1, 6, dt);
    if (this.hasPole) this.run();
    bones.rightHand.rotation.x += 1.15 * this.relaxed * (1 - 0.5 * this.hunger);
    if (!jump || !stats.vault || !body.pole) return;
    const k = Math.min(1, jump.clock / jump.time);
    const travelled = (jump.from - zombie.x) * this.world.map.grid.tile;
    poseVault(rig, k, body.pole, body.kneel, travelled, this.hasPole);
    if (this.hasPole && k >= RELEASE) this.dropPole();
  }

  /** Brilho do golpe e, perto de uma bandeira, um pulso vermelho com faíscas subindo. */
  private updateBoost(dt: number) {
    const { boost, x } = this.zombie;
    this.boost = damp(this.boost, boost && this.state === 'alive' ? 1 : 0, 6, dt);
    const pulse = this.boost * (0.17 + 0.07 * Math.sin(this.clock * 6));
    const flash = this.flash * 0.4;
    const { cold } = this;
    this.material.emissive.setRGB(flash + pulse, flash + 0.07 * cold, flash + 0.13 * cold);
    if (!boost || this.state !== 'alive' || this.world.calm) return;
    this.nextSpark -= dt;
    if (this.nextSpark > 0 || x > this.world.map.grid.cols) return;
    this.nextSpark = dice.range(0.14, 0.26);
    this.emit(RAGE, dice.range(0.1, 0.7), dice.range(0.7, 1.2));
  }

  /** O gelo nos pés, a cor de frio e, depois que ele quebra, flocos caindo enquanto está lento. */
  private updateCold(dt: number) {
    const { frozen, chilled, x } = this.zombie;
    const alive = this.state === 'alive';
    if (alive && frozen > 0) {
      if (!this.ice) this.root.add((this.ice = new IceBlock(this.body.shadow)).object);
      this.ice.update(dt, frozen);
    } else this.breakIce();
    const goal = !alive ? 0 : frozen > 0 ? 1 : chilled > 0 ? CHILLED : 0;
    this.cold = damp(this.cold, goal, goal === 1 ? 16 : 4, dt);
    if (this.state !== 'dying' || this.death !== 'ash') {
      this.material.color.lerpColors(WARM, ICY, this.cold);
      this.rider?.material.color.copy(this.material.color);
    }
    if (!alive || frozen > 0 || chilled <= 0 || this.world.calm) return;
    this.nextFlake -= dt;
    if (this.nextFlake > 0 || x > this.world.map.grid.cols) return;
    this.nextFlake = dice.range(0.16, 0.32);
    this.emit(FROST, dice.range(0.5, 1.2), dice.range(-0.7, -0.4));
  }

  private breakIce() {
    if (!this.ice) return;
    this.ice.object.removeFromParent();
    this.ice = null;
    shatterIce(this.world, this.root.position, this.body.shadow * this.size);
    this.world.sound('crack', this.root.position);
  }

  /** O meio do corpo, no mundo. */
  chest() {
    return this.root.localToWorld(new Vector3(0, CHEST, 0));
  }

  /** Um pontinho de luz em volta do corpo, que sobe ou desce. */
  private emit(material: MeshBasicMaterial, height: number, rise: number) {
    const { shadow } = this.body;
    const position = this.root.position.clone();
    position.x += dice.range(-1.1, 1.1) * shadow;
    position.y += height;
    position.z += shadow;
    const velocity = new Vector3(0, rise, 0);
    this.world.particles.spark({
      position,
      velocity,
      life: 0.6,
      size: dice.range(0.03, 0.05),
      material,
    });
  }

  private holdFlag() {
    const flag = createFlag();
    flag.position.set(...(this.body.grip ?? ([0, 0, 0] as const)));
    flag.rotation.y = -this.body.yaw;
    this.rig.bones.rightHand.add(flag);
    return flag;
  }

  private dropFlag(flag: Group) {
    this.flag = null;
    this.loose.push(
      new LoosePart(flag, this.placeField(), {
        center: new Vector3(...FLAG_CENTER),
        velocity: new Vector3(0.3, 0.8, 0.3),
        spin: new Vector3(-1.6, 0, -0.9),
        rest: 0.08,
        life: 2,
      }),
    );
  }

  private holdDoor() {
    const door = createDoor();
    door.position.set(...(this.body.door ?? ([0, 0, 0.5] as const)));
    door.rotation.set(DOOR_TILT, DOOR_TURN, 0);
    this.rig.bones.torso.add(door);
    return door;
  }

  private dropDoor(door: Group) {
    this.door = null;
    this.loose.push(
      new LoosePart(door, this.placeField(), {
        center: new Vector3(),
        velocity: new Vector3(-0.5, 0.9, 0.3),
        spin: new Vector3(-2.4, 0, 0.5),
        rest: 0.12,
        life: 2,
      }),
    );
  }

  /** Quem estava nas costas cai para o lado e some com ele. */
  private dropRider(rider: BackRider) {
    this.loose.push(
      new LoosePart(rider.root, this.placeField(), {
        center: new Vector3(0, 0.5, 0),
        velocity: new Vector3(0.9, 2.2, 0.5),
        spin: new Vector3(-2, 0, -5),
        rest: 0.2,
        life: 1.9,
      }),
    );
  }

  private dropPole() {
    const { pole } = this.rig;
    if (!pole || !this.body.pole) return;
    this.hasPole = false;
    this.loose.push(
      new LoosePart(pole, this.placeField(), {
        center: new Vector3(...this.body.pole.center),
        velocity: new Vector3(0.5, 0.7, 0),
        spin: new Vector3(0, 0, -1.6),
        rest: 0.05,
        life: 1.8,
      }),
    );
  }

  /** Uma perna do passo. A que vai para a frente dobra o joelho; a do chão fica reta. */
  private step(side: 'left' | 'right', swing: number, drive: number, walking: number) {
    const { bones } = this.rig;
    const forward = Math.max(0, drive);
    const thigh = -swing * this.body.stride - forward * 0.22;
    const knee = forward * 0.62;
    bones[`${side}Thigh`].rotation.x = thigh * walking;
    bones[`${side}Shin`].rotation.x = knee * walking;
    bones[`${side}Foot`].rotation.x = (-(thigh + knee) + forward * 0.12) * walking;
  }

  private updateGroan(dt: number) {
    this.nextGroan -= dt;
    if (this.nextGroan > 0 || this.options.waiting) return;
    if (this.world.battle?.rules.status !== 'playing') return;
    this.nextGroan = dice.range(7, 15);
    this.world.sound('groan', this.root.position);
  }

  private updateDeath(dt: number) {
    const { sink, gone } = DEATH_TIME[this.death];
    if (this.death === 'ash') return this.crumble(sink, gone);
    if (this.death === 'knees') this.poseKnees();
    else if (this.death === 'swept') this.poseSwept();
    else this.poseBack();
    this.standUp(dt);
    this.rig.root.scale.setScalar(Math.max(0.001, 1 - smoothstep(this.clock, sink, sink + 0.4)));
    this.soul?.update(dt);
    return this.clock < gone;
  }

  /** Torrado: o chapéu se quebra e o corpo escurece, parado na pose em que estava. */
  private char() {
    this.flash = 0;
    if (this.hat) this.breakHat(this.hat);
    this.material.color.set(CHARRED);
    this.rider?.material.color.set(CHARRED);
  }

  /** Treme um instante e desmancha de cima para baixo. */
  private crumble(sink: number, gone: number) {
    const { rig, clock, size } = this;
    const k = smoothstep(clock, sink, sink + 0.3);
    rig.root.rotation.z = Math.sin(clock * 60) * 0.02 * smoothstep(clock, 0.3, sink);
    const wide = (1 + 0.25 * k) * (1 - smoothstep(clock, gone - 0.25, gone));
    rig.root.scale.set(Math.max(GONE, wide), Math.max(GONE, 1 - 0.95 * k), Math.max(GONE, wide));
    if (clock >= sink && !this.hasLanded) {
      this.hasLanded = true;
      for (const height of [0.25, 0.7, 1.15]) {
        const at = this.root.localToWorld(new Vector3(0, height, 0.1));
        this.world.particles.burst(at, {
          colors: ASH,
          count: this.world.calm ? 2 : 11,
          speed: 0.8 * size,
          lift: 1.3,
          size: 0.085 * size,
        });
      }
    }
    return clock < gone;
  }

  /** Sobe girando por cima do cortador e cai de costas mais à frente, onde perde a cabeça. */
  private poseSwept() {
    const { rig, clock, body } = this;
    const { time, far, high, middle } = SWEPT;
    const k = Math.min(1, clock / time);
    const air = 1 - k;
    const { bones } = rig;
    for (const side of ['left', 'right'] as const) {
      const way = side === 'left' ? 1 : -1;
      const flail = Math.sin(clock * 26 + way) * air;
      bones[`${side}Thigh`].rotation.set(-0.5 * air + 0.4 * flail, 0, 0.12 * way);
      bones[`${side}Shin`].rotation.set(0.6 * air, 0, 0);
      bones[`${side}Arm`].rotation.set(-0.3 - 0.8 * air, 0, (0.5 + 0.4 * flail) * way);
    }
    bones.torso.rotation.set(-0.12, 0, 0);
    // uma cambalhota inteira e mais um quarto de volta, até ficar deitado
    const angle = -(TAU + 1.5) * k;
    const center = middle * Math.sin(Math.PI * k);
    rig.root.rotation.x = angle;
    rig.root.position.y = high * 4 * k * air + center * (1 - Math.cos(angle)) + body.lying * k;
    rig.root.position.z = -center * Math.sin(angle);
    this.root.position.x = this.fellAt + far * k;
    this.lieDown(k);
    this.toppled = k;
    if (k < 1 || this.hasLanded) return;
    this.hasLanded = true;
    this.land(this.root.position, 'fall');
    this.dropHead('back');
  }

  /** Dobra as pernas, fica um instante de joelhos e tomba de frente. */
  private poseKnees() {
    const { rig, clock } = this;
    const { bones } = rig;
    const kneel = smoothstep(clock, 0.12, 0.5);
    const topple = keyframes(clock, [0.85, 1.25, 1.36, 1.48], [0, 1, 0.94, 1]);
    const wobble = Math.sin(clock * 15) * 0.09 * (1 - smoothstep(clock, 0.5, 0.95)) * kneel;
    for (const side of ['left', 'right'] as const) {
      bones[`${side}Thigh`].rotation.set(-0.12 * kneel, 0, 0);
      bones[`${side}Shin`].rotation.set(1.6 * kneel, 0, 0);
      bones[`${side}Foot`].rotation.set(0.5 * kneel, 0, 0);
    }
    bones.hips.rotation.set(0, 0, wobble);
    bones.torso.rotation.set(0.12 * kneel, 0, wobble);
    bones.leftArm.rotation.set(0.1 * kneel - 0.9 * topple, 0, 0.12);
    bones.rightArm.rotation.set(0.1 * kneel - 0.7 * topple, 0, -0.12);
    this.lieDown(topple);
    this.toppled = -topple;
    rig.root.rotation.x = 1.42 * topple;
    rig.root.position.y = -this.body.kneel * kneel * (1 - topple) + this.body.lying * topple;
  }

  /** Cai duro de costas, com os braços para o alto. */
  private poseBack() {
    const { rig, clock } = this;
    const { bones } = rig;
    const topple = keyframes(clock, [0.1, 0.6, 0.72, 0.84], [0, 1, 0.92, 1]);
    const kick = Math.sin(smoothstep(clock, 0.35, 0.95) * Math.PI);
    for (const side of ['left', 'right'] as const) {
      const spread = side === 'left' ? 1 : -1;
      bones[`${side}Thigh`].rotation.set(-0.5 * kick, 0, 0.12 * spread * topple);
      bones[`${side}Shin`].rotation.set(0.35 * kick, 0, 0);
      bones[`${side}Foot`].rotation.set(0.2 * topple, 0, 0);
      bones[`${side}Arm`].rotation.set(-0.3 - 0.9 * kick, 0, (0.15 + 0.75 * topple) * spread);
    }
    bones.torso.rotation.set(-0.12 * topple, 0, 0);
    if (this.death === 'soul') bones.head.rotation.set(-0.1 - 0.15 * topple, 0, 0.2 * topple);
    this.lieDown(topple);
    this.toppled = topple;
    rig.root.rotation.x = -1.5 * topple;
    rig.root.position.y = this.body.lying * topple;
  }

  /** Quem está deitado já é bem visto de cima, então a inclinação some enquanto ele cai. */
  private lieDown(k: number) {
    this.root.rotation.x = -this.world.lean.angle * (1 - k);
  }

  private updateGulp() {
    const k = Math.min(1, this.clock / GULP_TIME);
    this.root.position.lerp(this.mouth!(), k);
    this.root.scale.setScalar(Math.max(0.001, this.size * (1 - k)));
    return k < 1;
  }

  private wearHat(kind: HatKind) {
    const hat = new Group();
    const shape = hatShape(kind);
    hat.add(new Mesh(shape, HAT_PAINT), new Mesh(shape, THIN_INK));
    const { position, scale } = this.body.hat;
    hat.position.set(...position);
    hat.rotation.set(-0.12, 0, HAT_TILT[kind]);
    hat.scale.setScalar(scale);
    this.rig.bones.head.add(hat);
    return hat;
  }

  private breakHat(hat: Group) {
    const kind = this.zombie.stats.hat?.kind ?? 'pot';
    this.hat = null;
    this.scatter(hat, new Vector3(0, 0.6, 0), HAT_SHARDS[kind], 16);
    hat.removeFromParent();
    this.world.sound(kind, this.root.position);
  }

  /** O braço do lado da câmera cai no gramado e deixa o osso à mostra. */
  private dropArm() {
    const arm = this.body.loose?.arm;
    if (!arm) return;
    this.hasArm = false;
    const { leftHand } = this.rig.bones;
    this.scatter(leftHand, new Vector3(), SCRAPS, 7);
    this.toss('leftHand', {
      center: new Vector3(...arm.center),
      velocity: new Vector3(dice.range(0.1, 0.5), 1.5, dice.range(0.3, 0.7)),
      spin: new Vector3(dice.range(4, 7), dice.range(-2, 2), dice.range(-4, 4)),
      rest: arm.rest * this.size,
      life: 2,
    });
  }

  private dropHead(death: Death) {
    const part = this.body.loose?.head;
    if (!part) return;
    const { head } = this.rig.bones;
    this.scatter(head, new Vector3(), SCRAPS, 7);
    this.world.sound('pop', this.root.position);
    // de joelhos ela cai para a frente; de costas, voa para trás com o corpo
    const way = death === 'knees' ? -1 : 1;
    this.toss('head', {
      center: new Vector3(...part.center),
      velocity: new Vector3(way * dice.range(0.35, 0.7), 2.3, dice.range(0.35, 0.65)),
      spin: new Vector3(dice.range(-1, 1), dice.range(-2, 2), -way * dice.range(4, 7)),
      rest: part.rest * this.size,
      life: DEATH_TIME[this.death].gone - this.clock,
    });
  }

  private toss(bone: 'head' | 'leftHand', toss: ConstructorParameters<typeof LoosePart>[2]) {
    this.loose.push(new LoosePart(this.rig.bones[bone], this.placeField(), toss));
  }

  /** Põe o campo aos pés dele, na primeira vez que algo se solta. */
  private placeField() {
    if (!this.field.parent) {
      this.field.position.copy(this.root.position);
      this.root.parent?.add(this.field);
      this.field.updateWorldMatrix(true, false);
    }
    return this.field;
  }

  private releaseSoul() {
    this.soul = new ZombieSoul(this.look, this.rig);
    const field = this.placeField();
    field.worldToLocal(this.soul.root.position.copy(this.root.position));
    this.soul.root.rotation.y = this.body.yaw;
    field.add(this.soul.root);
    this.world.sound('soul', this.root.position);
  }

  /** Solta pedacinhos de um ponto de uma peça. */
  private scatter(
    part: Group | ZombieRig['bones']['head'],
    at: Vector3,
    colors: string[],
    count: number,
  ) {
    part.updateWorldMatrix(true, false);
    this.world.particles.burst(part.localToWorld(at), {
      colors,
      count: this.world.calm ? 3 : count,
      speed: 1.2,
      lift: 2,
      size: 0.05,
    });
  }
}
