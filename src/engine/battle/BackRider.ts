import { Group, Vector3, type MeshToonMaterial, type Object3D } from 'three';
import { characterToon } from '../render/toon';
import { heldBy, poseRider } from './riderPose';
import { ZombieRig, type ZombieLook } from './ZombieRig';

/** Do pé do zumbinho até a gola, por onde a mão o segura. */
const SCRUFF = 0.5;
const hand = new Vector3();

/** O zumbinho nas costas do gigante, até ser lançado. Depois disso ele é um zumbi como os outros. */
export class BackRider {
  readonly root = new Group();
  readonly material: MeshToonMaterial;
  private readonly rig: ZombieRig;
  private readonly seat: Vector3;
  private clock = 0;

  constructor(look: ZombieLook, back: Object3D, seat: readonly [number, number, number]) {
    this.material = characterToon({ map: look.painting });
    this.rig = new ZombieRig(look, this.material);
    this.seat = new Vector3(...seat);
    this.root.scale.setScalar(look.body.size ?? 1);
    this.root.position.copy(this.seat);
    this.root.add(this.rig.root);
    back.add(this.root);
  }

  /** `throwing`: segundos desde que o gigante parou para pegá-lo, ou nulo. */
  update(dt: number, holder: Object3D, grip: Vector3, throwing: number | null, windup: number) {
    this.clock += dt;
    const held = throwing === null ? 0 : heldBy(throwing, windup);
    poseRider(this.rig, this.clock, held);
    this.root.position.copy(this.seat);
    if (!held) return;
    holder.updateWorldMatrix(true, false);
    holder.localToWorld(hand.copy(grip));
    this.root.parent!.worldToLocal(hand);
    hand.y -= SCRUFF * this.root.scale.x;
    this.root.position.lerp(hand, held);
  }

  dispose() {
    this.root.removeFromParent();
    this.rig.dispose();
    this.material.dispose();
  }
}
