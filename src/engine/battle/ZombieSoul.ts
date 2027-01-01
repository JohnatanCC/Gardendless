import { Group, Mesh, MeshBasicMaterial, MeshToonMaterial, TorusGeometry } from 'three';
import { smoothstep } from '@/core/math';
import { CHARACTER_LIGHT } from '../render/toon';
import { ZombieRig, type ZombieLook } from './ZombieRig';

export const SOUL_TIME = 3;
const RISE = 2.7;
const OPACITY = 0.62;
const HALO = new TorusGeometry(0.17, 0.022, 8, 28);

/** Marca só a profundidade, para não se ver o avesso da alma através dela. */
const HOLLOW = new MeshBasicMaterial({ colorWrite: false });

/** A alma que sai do corpo e sobe, com auréola e tudo. */
export class ZombieSoul {
  readonly root = new Group();
  private readonly rig: ZombieRig;
  private readonly skin: MeshToonMaterial;
  private readonly gold = new MeshBasicMaterial({ color: '#ffe27a', transparent: true });
  private clock = 0;

  constructor(look: ZombieLook, body: ZombieRig) {
    this.skin = new MeshToonMaterial({
      map: look.painting,
      gradientMap: CHARACTER_LIGHT,
      color: '#bfe9ff',
      emissive: '#4d8fb5',
      transparent: true,
      opacity: 0,
    });
    this.rig = new ZombieRig(look, HOLLOW, { ink: false });
    this.rig.copyPose(body);
    this.rig.mesh.renderOrder = 1;
    this.rig.overlay(this.skin).renderOrder = 2;

    const halo = new Mesh(HALO, this.gold);
    halo.position.set(...look.body.halo);
    halo.rotation.x = Math.PI / 2 - 0.25;
    halo.renderOrder = 2;
    this.rig.bones.head.add(halo);
    this.root.add(this.rig.root);
    this.root.scale.setScalar(look.body.size ?? 1);
  }

  update(dt: number) {
    this.clock += dt;
    const { clock, rig } = this;
    const { bones } = rig;
    const k = Math.min(1, clock / SOUL_TIME);
    this.root.position.y = RISE * k * (0.35 + 0.65 * k);
    rig.root.position.x = Math.sin(clock * 2.4) * 0.09 * k;
    rig.root.rotation.z = Math.sin(clock * 2.4 + 1) * 0.08;

    // olha para cima e bate os braços devagar, como se nadasse
    const open = smoothstep(clock, 0, 0.7);
    const flap = Math.sin(clock * 5.2);
    bones.torso.rotation.set(-0.12 * open, 0, 0);
    bones.head.rotation.set(-0.3 * open, 0, Math.sin(clock * 1.7) * 0.1);
    bones.leftArm.rotation.set(-0.2, 0, (1.05 + flap * 0.4) * open);
    bones.rightArm.rotation.set(-0.2, 0, -(1.05 + flap * 0.4) * open);
    bones.leftThigh.rotation.set(0.25 * open + flap * 0.08, 0, 0);
    bones.rightThigh.rotation.set(0.1 * open - flap * 0.08, 0, 0);
    bones.leftShin.rotation.set(0.5 * open, 0, 0);
    bones.rightShin.rotation.set(0.7 * open, 0, 0);

    const shown = smoothstep(clock, 0, 0.35) * (1 - smoothstep(clock, SOUL_TIME - 1.1, SOUL_TIME));
    this.skin.opacity = OPACITY * shown;
    this.gold.opacity = shown;
    // some junto com a cor, senão deixa um recorte vazio no fim
    this.root.visible = shown > 0.01;
  }

  dispose() {
    this.rig.dispose();
    this.skin.dispose();
    this.gold.dispose();
  }
}
