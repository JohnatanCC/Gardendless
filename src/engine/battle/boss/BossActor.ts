import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  TorusGeometry,
  Vector3,
  type MeshToonMaterial,
} from 'three';
import { damp, smoothstep } from '@/core/math';
import { dice } from '@/core/random';
import { paceOf } from '@/domain/battle/Battle';
import type { ZombieInBattle } from '@/domain/battle/types';
import { cellCenter } from '@/domain/grid';
import type { Frame, Uniform } from '../../frame';
import { cartoonMesh } from '../../render/cartoonMesh';
import { THIN_INK } from '../../render/ink';
import { characterToon } from '../../render/toon';
import type { GardenWorld } from '../../world/GardenWorld';
import { LoosePart } from '../LoosePart';
import { bossPose, type BossPose } from './bossPose';
import { BossRig, ORNAMENTS, SIGNS, type BossLook } from './BossRig';
import { GOO_COLORS } from './GooSpikes';
import { createShellMaterial } from './materials';

/** De meio lado, com as placas da concha para a câmera. */
const YAW = MathUtils.degToRad(-62);
/** Da frente do corpo, que é onde as regras o põem, até o meio do modelo. */
const MIDDLE = 1;
/** Entre duas fileiras, ele fica um pouco para a da frente: assim a concha cobre as duas na tela. */
const FORWARD = 0.78;
const CHEST = 1;
const SHARDS = ['#6a2fb0', '#45188a', '#9a63d8', '#3fd0c4', '#e9dcff'];
const FURY = 0.1;
const WARM = new Color('#ffffff');
const ICY = new Color('#b0e1f6');

/** A fuga: a concha estoura, ele fica sem jeito e desliza de ré para fora do gramado. */
const FLEE = { breaks: 0.16, leaves: 1.75, hurries: 0.9, speed: 2.6 };

const GEM = cartoonMesh(
  new OctahedronGeometry(0.2).scale(0.8, 1.25, 0.8).toNonIndexed(),
  characterToon({ color: '#67dccb', emissive: '#1c2f5c' }),
  { ink: THIN_INK },
);
const STREAK = new MeshBasicMaterial({
  color: '#d9c8ff',
  transparent: true,
  opacity: 0.75,
  depthWrite: false,
});
const streakShape = new TorusGeometry(1, 0.035, 6, 24, 1.5).rotateY(Math.PI / 2);

/** Uma placa solta: redonda a de contramão, quadradas as outras. */
function looseSign(name: string) {
  const shape =
    name === 'pare'
      ? new CylinderGeometry(0.22, 0.22, 0.05, 20).rotateZ(Math.PI / 2)
      : new BoxGeometry(0.05, 0.4, 0.4);
  return cartoonMesh(shape, characterToon({ color: SIGNS[name] }), { ink: THIN_INK });
}

/** O corpo do chefão. Onde ele está, o que faz e quanto aguenta vêm sempre das regras da batalha. */
export class BossActor {
  readonly root = new Group();
  /** Onde caem os pedaços: inclinado como ele, mas parado no lugar. */
  private readonly field = new Group();
  private readonly rig: BossRig;
  private readonly skin: MeshToonMaterial;
  private readonly shellSkin: MeshToonMaterial;
  private readonly wear: Uniform<number> = { value: 0 };
  private readonly streaks = new Group();
  private loose: LoosePart[] = [];
  private clock = dice.range(0, 6);
  private cracks = 0;
  private flash = 0;
  private cold = 0;
  private recoil = 0;
  private crawl = 1;
  private nextDrop = 0;
  /** Segundos desde que foi derrotado. */
  private fleeing: number | null = null;
  private fledFrom = 0;
  private isBare = false;
  private hasLeft = false;

  constructor(
    private readonly world: GardenWorld,
    private readonly zombie: ZombieInBattle,
    private readonly look: BossLook,
    private readonly options: { waiting?: boolean } = {},
  ) {
    this.skin = characterToon({ map: look.painting });
    this.shellSkin = createShellMaterial(look.shell.painting, look.shell.cracks, this.wear);
    this.rig = new BossRig(look, this.skin, this.shellSkin);
    for (const [turn, size] of [
      [0, 1.12],
      [2.1, 1.2],
      [4.2, 1.06],
    ]) {
      const streak = new Mesh(streakShape, STREAK);
      streak.rotation.x = turn;
      streak.scale.setScalar(size);
      this.streaks.add(streak);
    }
    this.streaks.visible = false;
    this.rig.shell.add(this.streaks);
    this.root.add(this.rig.root);
    this.root.rotation.set(-world.lean.angle, YAW, 0);
    this.field.rotation.x = -world.lean.angle;
    this.follow();
    this.rig.pose(bossPose(null), { clock: this.clock, crawl: 0 }, 0);
  }

  /** A onda sai daqui: a frente do corpo, no chão. */
  get front() {
    return this.root.position.x - MIDDLE;
  }

  hurt(soft = false) {
    this.flash = Math.max(this.flash, soft ? 0.4 : 0.8);
    if (!soft) this.recoil = 1;
  }

  fall() {
    this.fleeing = 0;
    this.flash = 1;
    this.fledFrom = this.root.position.x;
  }

  chest() {
    return this.root.localToWorld(new Vector3(0, CHEST, 0));
  }

  faceCenter() {
    this.root.updateWorldMatrix(true, true);
    return this.rig.bones.head.localToWorld(new Vector3(0, 0.38, 0.1));
  }

  update({ dt: seconds }: Frame) {
    const isFleeing = this.fleeing !== null;
    const dt = isFleeing ? seconds : seconds * paceOf(this.zombie);
    this.clock += dt;
    this.flash = damp(this.flash, 0, 9, seconds);
    this.recoil = damp(this.recoil, 0, 9, seconds);
    this.loose = this.loose.filter((part) => part.update(seconds));
    this.updateColor(seconds);
    if (this.fleeing !== null) return this.updateFlee(seconds, (this.fleeing += seconds));

    while (this.cracks < this.zombie.cracks) this.crack(this.cracks++);
    this.wear.value = damp(this.wear.value, this.cracks, 10, seconds);
    this.follow();
    const { act } = this.zombie;
    const pose = bossPose(act);
    const playing = this.world.battle?.rules.status === 'playing' && !this.options.waiting;
    this.crawl = damp(this.crawl, act ? 0 : playing ? 1 : 0.35, 5, dt);
    this.show({ ...pose, torso: pose.torso - 0.05 * this.recoil }, dt);
    this.updateSpin(pose, dt);
    return true;
  }

  dispose() {
    this.loose.forEach((part) => part.dispose());
    this.field.removeFromParent();
    this.rig.dispose();
    this.skin.dispose();
    this.shellSkin.dispose();
  }

  private follow() {
    const { x: col, row } = this.zombie;
    const { x, z } = cellCenter(this.world.map.grid, { col, row });
    const forward = this.world.battle ? FORWARD : 0;
    this.world.lean.apply(this.root.position.set(x + MIDDLE, 0.02, z + forward));
  }

  private show(pose: BossPose, dt: number) {
    this.rig.pose(pose, { clock: this.clock, crawl: this.crawl }, dt);
    const ground = this.world.lean.undo(this.root.position.clone());
    const size = this.look.body.shadow * (1 - 0.3 * Math.max(0, pose.hidden) - 0.12 * pose.rise);
    this.world.shadows.cast(ground.x, ground.z, size);
  }

  /** Girando: riscos de movimento e gosma que respinga para trás. */
  private updateSpin({ spin }: BossPose, dt: number) {
    this.streaks.visible = spin > 1.5;
    this.streaks.rotation.x += spin * 3 * dt;
    if (!spin || this.world.calm) return;
    this.nextDrop -= dt;
    if (this.nextDrop > 0) return;
    this.nextDrop = 0.05;
    const at = this.root.localToWorld(new Vector3(dice.range(-0.4, 0.4), 0.25, -0.9));
    this.world.particles.burst(at, {
      colors: GOO_COLORS,
      count: 2,
      speed: 1.2,
      lift: 2.4,
      size: 0.08,
    });
  }

  private updateColor(dt: number) {
    const { chilled, health, stats } = this.zombie;
    const isAlive = this.fleeing === null;
    const isFurious = isAlive && !!stats.boss && health <= stats.health * stats.boss.fury.below;
    const pulse = isFurious ? FURY * (1 + Math.sin(this.clock * 9)) : 0;
    this.cold = damp(this.cold, isAlive && chilled > 0 ? 1 : 0, 4, dt);
    const flash = this.flash * 0.38;
    for (const skin of [this.skin, this.shellSkin]) {
      skin.emissive.setRGB(flash + pulse, flash, flash + 0.05 * this.cold);
      skin.color.lerpColors(WARM, ICY, this.cold);
    }
  }

  // ---------- a concha

  /** Mais uma rachadura: cacos voam e alguns enfeites caem. */
  private crack(stage: number) {
    for (const name of ORNAMENTS[stage] ?? []) this.shed(name);
    this.shatter(this.world.calm ? 3 : 12);
    this.flash = 1;
  }

  /** Solta um cristal ou uma placa, que cai no gramado. */
  private shed(name: string) {
    const bone = this.rig.ornament(name);
    bone.updateWorldMatrix(true, false);
    const prop = SIGNS[name] ? looseSign(name) : GEM.clone();
    bone.add(prop);
    this.loose.push(
      new LoosePart(prop, this.placeField(), {
        center: new Vector3(),
        velocity: new Vector3(dice.range(-1, 0.7), dice.range(1.4, 2.4), dice.range(0.4, 1)),
        spin: new Vector3(dice.range(-4, 4), dice.range(-3, 3), dice.range(-5, 5)),
        rest: 0.14,
        life: 2.2,
      }),
    );
    this.rig.drop(name);
  }

  private shatter(count: number) {
    const at = this.rig.shell.getWorldPosition(new Vector3());
    for (const side of [-0.6, 0.1, 0.7]) {
      const from = at.clone();
      from.x += side;
      from.z += 0.5;
      this.world.particles.burst(from, {
        colors: SHARDS,
        count: Math.ceil(count / 3),
        speed: 2,
        lift: 2.6,
        size: 0.11,
      });
    }
  }

  /** Põe o lugar dos pedaços embaixo dele. */
  private placeField() {
    if (!this.field.parent) this.root.parent?.add(this.field);
    this.field.updateWorldMatrix(true, false);
    return this.field;
  }

  // ---------- derrota

  private updateFlee(dt: number, time: number) {
    if (time >= FLEE.breaks && !this.isBare) this.breakOut();
    const scared = this.isBare ? 1 - smoothstep(time, 1.2, FLEE.leaves) : 0;
    const run = Math.max(0, time - FLEE.leaves);
    if (run > 0 && !this.hasLeft) {
      this.hasLeft = true;
      this.world.sound('boss-flee', this.root.position);
    }
    // arranca devagar e vai pegando velocidade
    this.root.position.x =
      this.fledFrom + FLEE.speed * (run - FLEE.hurries * (1 - Math.exp(-run / FLEE.hurries)));
    this.crawl = damp(this.crawl, run > 0 ? 2.2 : 0, 6, dt);
    const shiver = scared * Math.sin(time * 46) * 0.045;
    const jump = this.isBare ? Math.max(0, Math.sin((time - FLEE.breaks) * 8)) : 0;
    const startled = jump * (1 - smoothstep(time, 0.3, 0.56));
    this.show(
      {
        ...bossPose(null),
        torso: -0.2 * scared + 0.16 * smoothstep(run, 0, 0.5) + shiver,
        head: -0.22 * scared + shiver,
        jaw: 0.4 * scared + 0.16,
        arm: 0.9 * scared + 0.3 * Math.sin(time * 14) * Number(run > 0),
        rise: 0.35 * startled,
        squash: -0.07 * startled,
      },
      dt,
    );
    const far = (this.world.map.grid.cols * this.world.map.grid.tile) / 2 + 4.5;
    return this.root.position.x < Math.max(far, this.fledFrom + 3);
  }

  /** A concha estoura, e aparece a cueca de corações. */
  private breakOut() {
    this.isBare = true;
    const at = this.rig.shell.getWorldPosition(new Vector3());
    const names = [...ORNAMENTS.flat(), 'cristal2', 'cristal7'];
    for (const name of names) {
      const isOn = this.rig.ornament(name).scale.x > 0.5;
      if (isOn) this.shed(name);
    }
    this.rig.breakShell();
    this.shatter(this.world.calm ? 9 : 48);
    this.world.blasts.at(at, 1.7, 'ice');
    this.world.quake.kick(0.1);
    this.world.sound('boss-break', at);
  }
}
