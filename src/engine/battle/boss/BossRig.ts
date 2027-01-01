import { Group, SkinnedMesh, Sphere, Vector3, type Bone, type Material, type Texture } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneModel } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { BossPose } from './bossPose';
import { setDetail } from '../../render/detail';
import { PLANT_INK } from '../../render/ink';
import { inkShape } from '../ZombieRig';

/** O chefão vem em duas peças: o corpo, com as costas que a concha esconde, e a concha. */
export interface BossLook {
  body: { shadow: number };
  model: GLTF;
  painting: Texture;
  shell: {
    model: GLTF;
    painting: Texture;
    /** As rachaduras: uma etapa em cada cor. Meio tom é risca, tom cheio é buraco. */
    cracks: Texture;
  };
}

/** Os ossos do corpo, com os nomes do modelo. */
const BONES = {
  torso: 'tronco',
  head: 'cabeca',
  jaw: 'queixo',
  bigEye: 'anteE',
  smallEye: 'anteD',
  gloveArm: 'bracoE',
  signArm: 'bracoD',
  sign: 'placa',
  back: 'costas',
} as const;
type BossBone = keyof typeof BONES;
/** A barra do pé, da frente para trás. */
const FOOT = ['pe1', 'pe2', 'pe3', 'pe4', 'pe5'];

/** O que se solta da concha em cada rachadura. Os outros dois cristais só caem quando ela estoura. */
export const ORNAMENTS = [
  ['aviso', 'cristal6'],
  ['pare', 'cristal3', 'cristal4'],
  ['seta', 'cristal1', 'cristal5'],
] as const;
/** O que é placa, e não cristal, e a cor dela. */
export const SIGNS: Record<string, string | undefined> = {
  aviso: '#e0b81c',
  seta: '#dd8f26',
  pare: '#cf2b2b',
};

/** O meio da concha e o raio dela, no modelo. */
const SHELL = { center: new Vector3(0, 1.24, -0.5), radius: 1.02 };
/** O corpo encolhe para este ponto, logo atrás da boca da concha. */
const MOUTH = new Vector3(0, 1, 0.1);
/** Quase nada: um osso com escala zero estraga as contas da luz. */
const GONE = 1e-4;
const REACH = new Sphere(new Vector3(0, 1.2, 0), 4);

function dress(model: GLTF, material: Material) {
  const scene = cloneModel(model.scene) as Group;
  const bones = new Map<string, Bone>();
  const meshes: SkinnedMesh[] = [];
  scene.traverse((object) => {
    if (object instanceof SkinnedMesh) meshes.push(object);
    if ((object as Bone).isBone) bones.set(object.name, object as Bone);
  });
  const [mesh] = meshes;
  mesh.material = material;
  mesh.boundingSphere = REACH;
  mesh.onBeforeRender = () => setDetail(mesh.geometry, 'near');
  const ink = new SkinnedMesh(inkShape(mesh.geometry), PLANT_INK);
  ink.bind(mesh.skeleton, mesh.bindMatrix);
  ink.boundingSphere = REACH;
  mesh.parent!.add(ink);
  const bone = (name: string) => {
    const found = bones.get(name);
    if (!found) throw new Error(`O modelo do chefão não tem o osso "${name}".`);
    return found;
  };
  return { scene, mesh, bone };
}

/** O corpo e a concha do chefão, com os ossos à mão. Olha para +Z, com o pé em y = 0. */
export class BossRig {
  readonly root = new Group();
  readonly bones = {} as Record<BossBone, Bone>;
  /** A concha gira em volta do meio dela. */
  readonly shell = new Group();
  private readonly body: ReturnType<typeof dress>;
  private readonly casing: ReturnType<typeof dress>;
  private readonly foot: { bone: Bone; x: number; y: number }[];
  private readonly roller = new Group();
  private angle = 0;

  constructor(look: BossLook, skin: Material, shellSkin: Material) {
    this.body = dress(look.model, skin);
    this.casing = dress(look.shell.model, shellSkin);
    for (const key of Object.keys(BONES) as BossBone[])
      this.bones[key] = this.body.bone(BONES[key]);
    this.foot = FOOT.map((name) => {
      const bone = this.body.bone(name);
      return { bone, x: bone.position.x, y: bone.position.y };
    });
    this.casing.scene.position.copy(SHELL.center).negate();
    this.roller.add(this.casing.scene);
    this.shell.add(this.roller);
    this.root.add(this.body.scene, this.shell);
    // enquanto a concha existe, as costas ficam guardadas
    this.bones.back.scale.setScalar(GONE);
  }

  /** O osso de um cristal ou de uma placa da concha. */
  ornament(name: string) {
    return this.casing.bone(name);
  }

  /** Some com um enfeite: ele encolhe para a própria base e fecha o buraco. */
  drop(name: string) {
    this.ornament(name).scale.setScalar(GONE);
  }

  /** Sem a concha, as costas aparecem. */
  breakShell() {
    this.shell.visible = false;
    this.bones.back.scale.setScalar(1);
  }

  /** `breath` é o balanço de quem está parado ou rastejando, e `dt` faz a concha girar. */
  pose(pose: BossPose, breath: { clock: number; crawl: number }, dt: number) {
    const { bones, body, shell, roller } = this;
    const { clock, crawl } = breath;
    const calm = 1 - pose.hidden;
    const sway = Math.sin(clock * 1.9);
    bones.torso.rotation.set(pose.torso + 0.035 * sway, 0.04 * Math.sin(clock * 1.1), 0);
    bones.head.rotation.set(
      pose.head + 0.05 * Math.sin(clock * 1.9 - 0.7),
      0.09 * Math.sin(clock * 0.8),
      0.04 * Math.sin(clock * 1.3),
    );
    bones.jaw.rotation.x = pose.jaw + 0.035 * (1 + Math.sin(clock * 1.9 + 1));
    // as antenas balançam atrasadas, cada uma no seu tempo
    bones.bigEye.rotation.set(
      0.1 * Math.sin(clock * 2.6 - 1) - 0.5 * pose.head,
      0,
      0.14 * Math.sin(clock * 1.7),
    );
    bones.smallEye.rotation.set(
      0.14 * Math.sin(clock * 3.1) - 0.6 * pose.head,
      0,
      0.16 * Math.sin(clock * 2.3 + 2),
    );
    bones.signArm.rotation.set(-pose.arm + 0.08 * Math.sin(clock * 1.9 + 0.6), 0, 0.05 * sway);
    bones.sign.rotation.set(0.1 * Math.sin(clock * 2.1 + 1.4), 0, 0.09 * Math.sin(clock * 1.5));
    bones.gloveArm.rotation.set(0.1 * Math.sin(clock * 1.9 - 0.4) - 0.4 * pose.arm, 0, 0);
    // a barra ondula de trás para a frente, como a de uma lesma
    this.foot.forEach(({ bone, x, y }, i) => {
      const phase = clock * 3.2 + i * 1.25;
      bone.position.y = y + (0.012 + 0.03 * crawl) * (1 + Math.sin(phase));
      bone.position.x = x + 0.02 * crawl * Math.sin(phase * 0.5);
    });

    const size = Math.max(GONE, calm);
    body.scene.scale.setScalar(size);
    body.scene.position.copy(MOUTH).multiplyScalar(1 - size);

    const hidden = Math.min(1, Math.max(0, pose.hidden));
    const { center, radius } = SHELL;
    shell.position.set(
      0,
      center.y + (radius - center.y) * hidden + 0.02 * sway * calm,
      center.z * (1 - 0.8 * hidden),
    );
    this.angle = pose.spin ? this.angle + pose.spin * dt * Math.PI * 2 : 0;
    roller.rotation.x = this.angle + 0.25 * pose.torso * calm + 0.012 * sway * calm;
    this.root.position.set(0, pose.rise, -pose.back);
    this.root.scale.set(1 + pose.squash * 0.5, 1 - pose.squash, 1 + pose.squash * 0.5);
  }

  dispose() {
    this.body.mesh.skeleton.dispose();
    this.casing.mesh.skeleton.dispose();
  }
}
