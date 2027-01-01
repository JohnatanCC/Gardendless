import { Vector2, Vector3, type PerspectiveCamera } from 'three';
import { stage } from '@/core/stage';
import { clamp, damp, smoothstep } from '@/core/math';
import { dice } from '@/core/random';
import type { PlantAction } from '@/domain/types';
import type { Uniform } from '../frame';

/** Valores que o shader dos olhos lê. Tudo vai de 0 a 1, menos `uLook`, que é a direção do olhar. */
export interface EyeUniforms {
  uShut: Uniform<number>;
  uHappy: Uniform<number>;
  uPain: Uniform<number>;
  uAngry: Uniform<number>;
  uSurprised: Uniform<number>;
  uDroopy: Uniform<number>;
  uLook: Uniform<Vector2>;
}

export const createEyeUniforms = (): EyeUniforms => ({
  uShut: { value: 0 },
  uHappy: { value: 0 },
  uPain: { value: 0 },
  uAngry: { value: 0 },
  uSurprised: { value: 0 },
  uDroopy: { value: 0 },
  uLook: { value: new Vector2() },
});

export interface Expression {
  happy?: number;
  pain?: number;
  angry?: number;
  surprised?: number;
  /** Olhos bem fechados. */
  shut?: number;
}

export interface EyeInput {
  action: PlantAction;
  actionTime: number;
  /** Cara do ataque, que muda de planta para planta. */
  attackFace: Expression;
  /** Cara e olhar impostos por uma reação (susto, braveza). Ganham dos demais. */
  reaction?: { face: Expression; look?: readonly [number, number] | null } | null;
  comfort: number;
  camera: PerspectiveCamera;
  /** Onde ficam os olhos, no mundo. */
  center: Vector3;
  /** Ponto que ela acompanha com os olhos. */
  follow?: Vector3;
}

const LOOK_RANGE = new Vector2(42, 26);
const BLINK_TIME = 0.19;

function commonFace(action: PlantAction, time: number): Expression {
  switch (action) {
    case 'happy':
      return { happy: time > 0.06 && time < 1.42 ? 1 : 0 };
    case 'hurt':
      return { pain: time < 0.46 ? 1 : 0, surprised: time >= 0.46 ? 0.5 : 0 };
    case 'plant':
      return { shut: time < 0.5 ? 1 : 0, surprised: time > 0.5 && time < 1.05 ? 1 : 0 };
    default:
      return {};
  }
}

/** Piscadas, olhar e humor. Serve para qualquer planta cujo shader use `EyeUniforms`. */
export class EyeController {
  private nextBlink = 1.6;
  private blink = -1;
  private doubleBlink = false;
  private nextLook = 0;
  private nextSmile = 5;
  private clock = 0;
  private readonly look = new Vector2();
  private readonly face = { happy: 0, pain: 0, angry: 0, surprised: 0, shut: 0, droopy: 0 };
  private readonly eyes = new Vector3();
  private readonly target = new Vector3();

  constructor(
    readonly uniforms: EyeUniforms,
    private readonly pointer: PointerWatcher,
    private readonly calm: boolean,
  ) {}

  update(dt: number, input: EyeInput) {
    this.clock += dt;
    const wanted = this.wantedFace(dt, input);
    this.approach('droopy', input.action === 'idle' ? (1 - input.comfort) * 0.62 : 0, 7, dt);
    this.approach('happy', wanted.happy ?? 0, 20, dt);
    this.approach('pain', wanted.pain ?? 0, wanted.pain ? 60 : 16, dt);
    this.approach('angry', wanted.angry ?? 0, 14, dt);
    this.approach('surprised', wanted.surprised ?? 0, 16, dt);
    this.approach('shut', wanted.shut ?? 0, wanted.shut ? 60 : 18, dt);
    const blink = this.updateBlink(dt, input.action, wanted);
    this.updateLook(dt, input);

    const { uniforms, face } = this;
    uniforms.uShut.value = Math.max(blink, face.shut) * (1 - face.happy);
    uniforms.uHappy.value = face.happy;
    uniforms.uPain.value = face.pain;
    uniforms.uAngry.value = face.angry;
    uniforms.uSurprised.value = face.surprised;
    uniforms.uDroopy.value = face.droopy;
  }

  private wantedFace(dt: number, input: EyeInput): Expression {
    const { action, actionTime, attackFace, reaction, comfort } = input;
    const face = { ...(action === 'attack' ? attackFace : commonFace(action, actionTime)) };
    // quem está no lugar favorito sorri sozinha de vez em quando
    if (action === 'idle' && comfort > 0.5) {
      this.nextSmile -= dt;
      if (this.nextSmile < 0) {
        face.happy = 1;
        if (this.nextSmile < -1.1) this.nextSmile = dice.range(5, 9);
      }
    } else this.nextSmile = Math.max(this.nextSmile, 2.5);

    if (reaction) {
      face.happy = 0;
      face.angry = Math.max(face.angry ?? 0, reaction.face.angry ?? 0);
      face.surprised = Math.max(face.surprised ?? 0, reaction.face.surprised ?? 0);
      this.nextSmile = Math.max(this.nextSmile, 3);
    }
    return face;
  }

  private updateBlink(dt: number, action: PlantAction, face: Expression) {
    this.nextBlink -= dt;
    const busy = face.surprised || face.happy || face.pain || action === 'attack';
    if (this.nextBlink <= 0 && this.blink < 0 && !busy) {
      this.blink = 0;
      this.doubleBlink = !this.doubleBlink && dice.next() < 0.22;
    }
    if (this.blink < 0) return 0;
    this.blink += dt;
    const closing = this.blink / 0.07;
    const opening = 1 - (this.blink - 0.1) / (BLINK_TIME - 0.1);
    const amount = clamp(Math.min(closing, opening), 0, 1);
    if (this.blink > BLINK_TIME) {
      this.blink = -1;
      this.nextBlink = this.doubleBlink ? 0.09 : dice.range(1.7, 4.6);
    }
    return smoothstep(amount, 0, 1);
  }

  private updateLook(dt: number, { action, camera, center, follow, reaction }: EyeInput) {
    const { look, eyes, target, pointer } = this;
    this.nextLook -= dt;
    eyes.copy(center).project(camera);
    if (follow) {
      target.copy(follow).project(camera);
      look.set((target.x - eyes.x) * 1.6 * camera.aspect, -(target.y - eyes.y) * 1.6);
      this.nextLook = 0.5;
    } else if (action === 'attack') {
      look.set(0.9, 0.1);
      this.nextLook = 0.5;
    } else if (reaction?.look) {
      look.set(...reaction.look);
      this.nextLook = 0.6;
    } else if (pointer.isRecent()) {
      look.set((pointer.x - eyes.x) * 1.5 * camera.aspect, -(pointer.y - eyes.y) * 1.5);
    } else if (this.nextLook <= 0) {
      this.nextLook = dice.range(0.8, 2.6);
      if (dice.next() < 0.4) look.set(0, 0);
      else look.set(dice.range(-0.8, 0.9), dice.range(-0.45, 0.5));
    }
    if (look.length() > 1) look.normalize();
    const speed = this.calm ? 6 : 17;
    const current = this.uniforms.uLook.value;
    current.x = damp(current.x, look.x * LOOK_RANGE.x, speed, dt);
    current.y = damp(current.y, look.y * LOOK_RANGE.y, speed, dt);
  }

  private approach(name: keyof typeof this.face, target: number, speed: number, dt: number) {
    this.face[name] = damp(this.face[name], target, speed, dt);
  }
}

/** Posição do mouse, de -1 a 1, e se ele se mexeu há pouco. Um só para todas as plantas. */
export class PointerWatcher {
  x = 0;
  y = 0;
  private movedAt = -Infinity;

  start() {
    const onMove = (event: PointerEvent) => {
      const { left, width, height } = stage();
      this.x = ((event.clientX - left) / width) * 2 - 1;
      this.y = 1 - (event.clientY / height) * 2;
      this.movedAt = performance.now();
    };
    addEventListener('pointermove', onMove);
    return () => removeEventListener('pointermove', onMove);
  }

  isRecent = () => performance.now() - this.movedAt < 2200;
}
