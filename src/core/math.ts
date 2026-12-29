export const TAU = Math.PI * 2;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const lerp = (from: number, to: number, k: number) => from + (to - from) * k;

export function smoothstep(value: number, min: number, max: number) {
  const k = clamp((value - min) / (max - min), 0, 1);
  return k * k * (3 - 2 * k);
}

/** Aproxima `current` de `target` de um jeito que não depende da taxa de quadros. */
export const damp = (current: number, target: number, speed: number, dt: number) =>
  current + (target - current) * (1 - Math.exp(-speed * dt));

/** Traz um ângulo para o intervalo de -π a π. */
export const wrapAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Curva por pontos-chave, com passagem suave entre eles. Fora do intervalo, repete a ponta. */
export function keyframes(time: number, times: readonly number[], values: readonly number[]) {
  if (time <= times[0]) return values[0];
  for (let i = 1; i < times.length; i++) {
    if (time < times[i]) {
      const k = (time - times[i - 1]) / (times[i] - times[i - 1]);
      return lerp(values[i - 1], values[i], k * k * (3 - 2 * k));
    }
  }
  return values[values.length - 1];
}
