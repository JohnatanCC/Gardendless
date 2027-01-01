import {
  BufferGeometry,
  Group,
  SkinnedMesh,
  Sphere,
  Vector3,
  type Bone,
  type Material,
  type Texture,
} from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneModel } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { onlyDetail, setDetail } from '../render/detail';
import { PLANT_INK } from '../render/ink';
import type { ZombieStats } from '@/domain/battle/types';
import type { ZombieBody } from './zombieBody';

/** O modelo, a pintura e as medidas, carregados uma vez e divididos por todos os zumbis iguais. */
export interface ZombieLook {
  body: ZombieBody;
  model: GLTF;
  painting: Texture;
  /** Quem ele leva nas costas. */
  rider?: { stats: ZombieStats; look: ZombieLook };
}

/** Os ossos do modelo. Esquerda e direita são as do próprio zumbi. */
const BONES = {
  hips: 'quadril',
  torso: 'tronco',
  head: 'cabeca',
  jaw: 'queixo',
  leftArm: 'bracoE',
  leftHand: 'antebracoE',
  rightArm: 'bracoD',
  rightHand: 'antebracoD',
  leftThigh: 'coxaE',
  leftShin: 'canelaE',
  leftFoot: 'peE',
  rightThigh: 'coxaD',
  rightShin: 'canelaD',
  rightFoot: 'peD',
} as const;
export type ZombieBone = keyof typeof BONES;

/** Cabe qualquer zumbi em qualquer pose, até com a cabeça rolando ao lado ou o tronco erguido. */
const REACH = new Sphere(new Vector3(0, 0.9, 0), 3.4);

const inkShapes = new WeakMap<BufferGeometry, BufferGeometry>();

/** Versão leve da malha para o contorno, montada uma vez por modelo. */
export function inkShape(geometry: BufferGeometry) {
  let shape = inkShapes.get(geometry);
  if (!shape) {
    shape = new BufferGeometry();
    for (const name of ['position', 'normal', 'skinIndex', 'skinWeight']) {
      shape.setAttribute(name, geometry.attributes[name]);
    }
    shape.setIndex(onlyDetail(geometry, 'far').index);
    inkShapes.set(geometry, shape);
  }
  return shape;
}

/** O corpo de um zumbi com os ossos à mão. Olha para +Z, com os pés em y = 0. */
export class ZombieRig {
  readonly root = new Group();
  readonly bones = {} as Record<ZombieBone, Bone>;
  /** O balão de quem voa. */
  readonly balloon: Bone | undefined;
  /** A vara de quem salta. */
  readonly pole: Bone | undefined;
  readonly mesh: SkinnedMesh;
  private readonly restY = new Map<Bone, number>();

  constructor(look: ZombieLook, material: Material, { ink = true } = {}) {
    const scene = cloneModel(look.model.scene);
    const meshes: SkinnedMesh[] = [];
    const byName = new Map<string, Bone>();
    scene.traverse((object) => {
      if (object instanceof SkinnedMesh) meshes.push(object);
      if ((object as Bone).isBone) byName.set(object.name, object as Bone);
    });
    for (const key of Object.keys(BONES) as ZombieBone[]) {
      const bone = byName.get(BONES[key]);
      if (!bone) throw new Error(`O modelo do zumbi não tem o osso "${BONES[key]}".`);
      this.bones[key] = bone;
      this.restY.set(bone, bone.position.y);
    }

    this.balloon = byName.get('balao');
    this.pole = byName.get('vara');

    [this.mesh] = meshes;
    const { mesh } = this;
    mesh.material = material;
    mesh.boundingSphere = REACH;
    // o nível de longe só serve ao contorno: ele não respeita as costuras da pintura e mancha o rosto
    mesh.onBeforeRender = () => setDetail(mesh.geometry, 'near');
    this.root.add(scene);
    if (ink) this.overlay(PLANT_INK, inkShape(mesh.geometry));
  }

  /** Outra camada da mesma malha, presa aos mesmos ossos. */
  overlay(material: Material, geometry: BufferGeometry = this.mesh.geometry) {
    const layer = new SkinnedMesh(geometry, material);
    layer.bind(this.mesh.skeleton, this.mesh.bindMatrix);
    layer.boundingSphere = REACH;
    this.mesh.parent!.add(layer);
    return layer;
  }

  /** Abaixa ou levanta um osso em relação ao lugar de descanso. */
  lift(name: ZombieBone, amount: number) {
    const bone = this.bones[name];
    bone.position.y = this.restY.get(bone)! + amount;
  }

  /** Copia a pose de outro zumbi. */
  copyPose(other: ZombieRig) {
    for (const key of Object.keys(BONES) as ZombieBone[]) {
      this.bones[key].quaternion.copy(other.bones[key].quaternion);
    }
    if (this.balloon && other.balloon) this.balloon.scale.copy(other.balloon.scale);
  }

  dispose() {
    this.mesh.skeleton.dispose();
  }
}
