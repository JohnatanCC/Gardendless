import { Group, MathUtils, Mesh, Vector3, type MeshToonMaterial } from 'three';
import { damp, keyframes, smoothstep } from '@/core/math';
import { dice } from '@/core/random';
import type { ZombieInBattle } from '@/domain/battle/types';
import { cellCenter } from '@/domain/grid';
import type { Frame } from '../frame';
import { THIN_INK } from '../render/ink';
import { plantToon } from '../render/toon';
import type { GardenWorld } from '../world/GardenWorld';
import { pickDeath, type Death } from './deaths';
import { LoosePart } from './LoosePart';
import { potShape } from './potShape';
import { ZombieRig, type ZombieLook } from './ZombieRig';
import { SOUL_TIME, ZombieSoul } from './ZombieSoul';

/** Vira um pouco para a câmera, para o rosto aparecer. */
const YAW = MathUtils.degToRad(-62);
/** Do quadril ao tornozelo. */
const LEG = 0.33;
/** Quanto a coxa vai para cada lado no passo. */
const STRIDE = 0.4;
/** Quanto o corpo desce para ficar de joelhos. */
const KNEEL = 0.25;
const GULP_TIME = 0.16;
/** Segundos até o corpo começar a sumir e até ele sair de cena. */
const DEATH_TIME: Record<Death, { sink: number; gone: number }> = {
  knees: { sink: 2, gone: 2.4 },
  back: { sink: 1.7, gone: 2.1 },
  soul: { sink: 1.8, gone: SOUL_TIME },
};
const SCRAPS = ['#6b4220', '#9db08e', '#e6dfc9'];
const SHARDS = ['#c96f45', '#dd8354', '#8f4a2c', '#fffaf0'];

type State = 'alive' | 'dying' | 'gulped';

/** O corpo de um zumbi. Onde ele está e quanto aguenta vêm sempre das regras da batalha. */
export class ZombieActor {
  readonly root = new Group();
  private readonly rig: ZombieRig;
  private readonly material: MeshToonMaterial;
  private readonly z: number;
  /** Cada zumbi tem um jeito de andar um pouco diferente. */
  private readonly manner = { tilt: dice.range(-0.08, 0.08), sway: dice.range(0.8, 1.25) };
  private readonly loose: LoosePart[] = [];
  private state: State = 'alive';
  private death: Death = 'back';
  private soul: ZombieSoul | null = null;
  private clock = 0;
  private walk = dice.range(0, 6);
  /** 0 = andando, 1 = comendo. */
  private hunger = 0;
  private flash = 0;
  /** Tranco para trás de cada golpe. */
  private recoil = 0;
  private hasArm = true;
  /** O vaso na cabeça, enquanto não quebra. */
  private hat: Group | null = null;
  private nextGroan = dice.range(1, 6);
  private mouth: (() => Vector3) | null = null;

  constructor(
    private readonly world: GardenWorld,
    private readonly zombie: ZombieInBattle,
    private readonly look: ZombieLook,
  ) {
    this.material = plantToon({ map: look.painting });
    this.rig = new ZombieRig(look, this.material);
    if (zombie.stats.hat) this.hat = this.wearPot();
    this.z = cellCenter(world.map.grid, { col: 0, row: zombie.row }).z;
    this.root.add(this.rig.root);
    this.root.rotation.y = YAW;
    this.follow();
    this.updateWalk(0);
  }

  hurt() {
    this.flash = 1;
    this.recoil = 1;
    const { health, stats } = this.zombie;
    const bodyHealth = stats.hat?.breaksAt ?? stats.health;
    if (this.hat && health <= bodyHealth) this.breakHat(this.hat);
    if (this.hasArm && health <= bodyHealth / 2) this.dropArm();
  }

  /** Morre de um dos três jeitos. Sem dizer qual, sorteia. */
  fall(death = pickDeath(dice)) {
    this.state = 'dying';
    this.death = death;
    this.clock = 0;
    this.flash = 1;
    if (death === 'soul') this.releaseSoul();
    else this.dropHead(death);
  }

  /** Some para dentro da boca de quem o engoliu. */
  gulp(mouth: () => Vector3) {
    this.state = 'gulped';
    this.clock = 0;
    this.mouth = mouth;
  }

  /** Avança a animação. Devolve `false` quando já pode sair de cena. */
  update({ dt }: Frame) {
    this.clock += dt;
    this.flash = damp(this.flash, 0, 9, dt);
    this.recoil = damp(this.recoil, 0, 8, dt);
    this.material.emissive.setScalar(this.flash * 0.4);
    this.loose.forEach((part) => part.update(dt));
    if (this.state === 'gulped') return this.updateGulp();
    if (this.state === 'dying') return this.updateDeath(dt);
    this.follow();
    this.updateWalk(dt);
    this.updateGroan(dt);
    return true;
  }

  dispose() {
    this.loose.forEach((part) => part.dispose());
    this.soul?.root.removeFromParent();
    this.soul?.dispose();
    this.rig.dispose();
    this.material.dispose();
  }

  private follow() {
    const { x } = cellCenter(this.world.map.grid, { col: this.zombie.x, row: 0 });
    this.root.position.set(x, 0.02, this.z);
  }

  private updateWalk(dt: number) {
    const { rig, manner, recoil } = this;
    const { bones } = rig;
    const eating = this.zombie.eating !== null;
    const playing = this.world.battle?.rules.status === 'playing';
    this.hunger = damp(this.hunger, eating ? 1 : 0, 7, dt);
    if (playing) this.walk += dt * (eating ? 12.5 : 3.7);
    const { hunger } = this;
    const walking = 1 - hunger;
    const swing = Math.sin(this.walk);
    const drive = Math.cos(this.walk);

    this.step('left', swing, drive, walking);
    this.step('right', -swing, -drive, walking);
    // o quadril desce o tanto que as pernas abertas encurtam
    rig.root.position.y = -LEG * (1 - Math.cos(swing * STRIDE * walking)) - 0.012 * hunger;

    const sway = swing * manner.sway * walking;
    bones.hips.rotation.set(0, sway * 0.1, sway * 0.05);
    bones.torso.rotation.set(
      0.1 + 0.2 * hunger + Math.abs(drive) * 0.05 * walking - recoil * 0.16,
      -sway * 0.16,
      sway * 0.07 + manner.tilt,
    );
    // a cabeça pesa: balança atrasada em relação ao corpo
    const late = Math.sin(this.walk - 0.9) * walking;
    bones.head.rotation.set(
      -0.06 + 0.1 * hunger * swing - recoil * 0.12,
      late * 0.05,
      late * 0.09 - manner.tilt,
    );
    bones.jaw.rotation.x = -0.16 * hunger * (1 + swing) - 0.05 * (1 + late) * walking;

    // braços soltos andando, para a frente quando agarra a planta
    bones.leftArm.rotation.set(-0.16 - 0.75 * hunger + sway * 0.26, 0, 0.05);
    bones.rightArm.rotation.set(-0.3 - 0.7 * hunger - sway * 0.26, 0, -0.05);
    bones.rightHand.rotation.set(-0.3 - (0.35 + swing * 0.18) * hunger + late * 0.12, 0, 0);
    if (this.hasArm) {
      bones.leftHand.rotation.set(-0.18 - (0.35 - swing * 0.18) * hunger - late * 0.12, 0, 0);
    }
  }

  /** Uma perna do passo. A que vai para a frente dobra o joelho; a do chão fica reta. */
  private step(side: 'left' | 'right', swing: number, drive: number, walking: number) {
    const { bones } = this.rig;
    const forward = Math.max(0, drive);
    const thigh = -swing * STRIDE - forward * 0.22;
    const knee = forward * 0.62;
    bones[`${side}Thigh`].rotation.x = thigh * walking;
    bones[`${side}Shin`].rotation.x = knee * walking;
    bones[`${side}Foot`].rotation.x = (-(thigh + knee) + forward * 0.12) * walking;
  }

  private updateGroan(dt: number) {
    this.nextGroan -= dt;
    if (this.nextGroan > 0 || this.world.battle?.rules.status !== 'playing') return;
    this.nextGroan = dice.range(7, 15);
    this.world.battle.say('groan', this.root.position);
  }

  private updateDeath(dt: number) {
    const { sink, gone } = DEATH_TIME[this.death];
    if (this.death === 'knees') this.poseKnees();
    else this.poseBack();
    this.rig.root.scale.setScalar(Math.max(0.001, 1 - smoothstep(this.clock, sink, sink + 0.4)));
    this.soul?.update(dt);
    return this.clock < gone;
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
    bones.torso.rotation.set(0.1 + 0.12 * kneel, 0, wobble);
    bones.leftArm.rotation.set(0.1 * kneel - 1.3 * topple, 0, 0.12);
    bones.rightArm.rotation.set(0.1 * kneel - 1.1 * topple, 0, -0.12);
    rig.root.rotation.x = 1.42 * topple;
    rig.root.position.y = -KNEEL * kneel * (1 - topple) + 0.1 * topple;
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
    bones.torso.rotation.set(0.1 - 0.16 * topple, 0, 0);
    if (this.death === 'soul') bones.head.rotation.set(-0.1 - 0.15 * topple, 0, 0.2 * topple);
    rig.root.rotation.x = -1.5 * topple;
    rig.root.position.y = 0.13 * topple;
  }

  private updateGulp() {
    const k = Math.min(1, this.clock / GULP_TIME);
    this.root.position.lerp(this.mouth!(), k);
    this.root.scale.setScalar(Math.max(0.001, 1 - k));
    return k < 1;
  }

  private wearPot() {
    const pot = new Group();
    const mesh = new Mesh(potShape(), plantToon({ vertexColors: true }));
    mesh.castShadow = true;
    pot.add(mesh, new Mesh(potShape(), THIN_INK));
    pot.position.set(-0.01, -0.03, -0.03);
    pot.rotation.set(-0.12, 0, 0.1);
    pot.scale.setScalar(0.8);
    this.rig.bones.head.add(pot);
    return pot;
  }

  private breakHat(hat: Group) {
    this.hat = null;
    this.scatter(hat, new Vector3(0, 0.6, 0), SHARDS, 16);
    hat.removeFromParent();
    this.world.battle?.say('pot', this.root.position);
  }

  /** O braço do lado da câmera cai no gramado e deixa o osso à mostra. */
  private dropArm() {
    this.hasArm = false;
    const { leftHand } = this.rig.bones;
    this.scatter(leftHand, new Vector3(), SCRAPS, 7);
    this.toss('leftHand', {
      center: new Vector3(0.01, -0.13, 0.03),
      velocity: new Vector3(dice.range(0.1, 0.5), 1.5, dice.range(0.3, 0.7)),
      spin: new Vector3(dice.range(4, 7), dice.range(-2, 2), dice.range(-4, 4)),
      rest: 0.05,
      life: 2,
    });
  }

  private dropHead(death: Death) {
    const { head } = this.rig.bones;
    this.scatter(head, new Vector3(), SCRAPS, 7);
    this.world.battle?.say('pop', this.root.position);
    // de joelhos ela cai para a frente; de costas, voa para trás com o corpo
    const way = death === 'knees' ? -1 : 1;
    this.toss('head', {
      center: new Vector3(-0.01, 0.17, -0.02),
      velocity: new Vector3(way * dice.range(0.35, 0.7), 2.3, dice.range(0.35, 0.65)),
      spin: new Vector3(dice.range(-1, 1), dice.range(-2, 2), -way * dice.range(4, 7)),
      rest: 0.2,
      life: DEATH_TIME[death].gone,
    });
  }

  private toss(bone: 'head' | 'leftHand', toss: ConstructorParameters<typeof LoosePart>[2]) {
    const ground = this.root.parent;
    if (ground) this.loose.push(new LoosePart(this.rig.bones[bone], ground, toss));
  }

  private releaseSoul() {
    this.soul = new ZombieSoul(this.look, this.rig);
    this.soul.root.position.copy(this.root.position);
    this.soul.root.rotation.copy(this.root.rotation);
    this.root.parent?.add(this.soul.root);
    this.world.battle?.say('soul', this.root.position);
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
