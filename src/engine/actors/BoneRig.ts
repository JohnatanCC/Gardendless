import { MathUtils, Quaternion, Vector3, type Bone, type Object3D } from 'three';

interface Rest {
  position: Vector3;
  quaternion: Quaternion;
  scale: Vector3;
}

const turn = new Quaternion();
const parentTurn = new Quaternion();
const localAxis = new Vector3();

/**
 * Os ossos de uma planta. Permite somar movimentos feitos por código (virar para a vizinha,
 * esticar o pescoço) por cima da animação que veio no modelo.
 */
export class BoneRig {
  private readonly bones = new Map<string, Bone>();
  private readonly rest = new Map<string, Rest>();

  /** `handled`: ossos que o código mexe. Eles voltam ao valor da animação a cada quadro. */
  constructor(
    model: Object3D,
    private readonly handled: readonly string[],
  ) {
    model.traverse((object) => {
      if ((object as Bone).isBone) this.bones.set(object.name, object as Bone);
    });
  }

  get(name: string): Bone {
    const bone = this.bones.get(name);
    if (!bone) {
      const known = [...this.bones.keys()].join(', ');
      throw new Error(`O modelo não tem o osso "${name}". Ossos: ${known}`);
    }
    return bone;
  }

  /** Antes da animação: desfaz o que o código somou no quadro anterior. */
  restore() {
    for (const [name, rest] of this.rest) {
      const bone = this.get(name);
      bone.position.copy(rest.position);
      bone.quaternion.copy(rest.quaternion);
      bone.scale.copy(rest.scale);
    }
  }

  /** Depois da animação: guarda o valor limpo. */
  capture() {
    for (const name of this.handled) {
      const bone = this.get(name);
      const rest = this.rest.get(name);
      if (rest) {
        rest.position.copy(bone.position);
        rest.quaternion.copy(bone.quaternion);
        rest.scale.copy(bone.scale);
      } else {
        this.rest.set(name, {
          position: bone.position.clone(),
          quaternion: bone.quaternion.clone(),
          scale: bone.scale.clone(),
        });
      }
    }
  }

  /** Gira em torno de um eixo do osso pai. */
  rotate(name: string, axis: Vector3, degrees: number) {
    if (!degrees) return;
    this.get(name).quaternion.premultiply(turn.setFromAxisAngle(axis, MathUtils.degToRad(degrees)));
  }

  /** Gira em torno de um eixo do mundo. */
  rotateInWorld(name: string, axis: Vector3, degrees: number) {
    if (!degrees) return;
    const bone = this.get(name);
    bone.parent!.getWorldQuaternion(parentTurn).invert();
    localAxis.copy(axis).applyQuaternion(parentTurn).normalize();
    bone.quaternion.premultiply(turn.setFromAxisAngle(localAxis, MathUtils.degToRad(degrees)));
  }

  /** Desloca por um vetor do mundo. */
  moveInWorld(name: string, offset: Vector3, amount: number) {
    const bone = this.get(name);
    bone.parent!.getWorldQuaternion(parentTurn).invert();
    bone.position.add(localAxis.copy(offset).multiplyScalar(amount).applyQuaternion(parentTurn));
  }
}
