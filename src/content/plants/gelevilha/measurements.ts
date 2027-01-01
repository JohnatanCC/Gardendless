/**
 * Medidas tiradas do modelo 3D por `tools/models/gelevilha/ossos.py`. Se o modelo mudar, elas mudam
 * junto.
 */
export const MOUTH = {
  /** Centro da abertura do tubo. */
  center: [-0.0008, 0.4948, 0.5591],
  /** Para onde o tubo aponta. */
  direction: [0.0019, -0.1335, 0.9911],
} as const;

/** `radii` é a meia largura e a meia altura. `shine` é o lugar do brilho com ela olhando para o meio. */
export const EYES = [
  {
    center: [-0.2234, 0.6372, 0.3508],
    right: [0.7591, 0, 0.651],
    up: [0.1582, 0.97, -0.1845],
    radii: [0.082, 0.099],
    tilt: -0.0208,
    shine: [0.014, 0.038],
  },
  {
    center: [-0.0512, 0.7048, 0.4232],
    right: [0.9883, 0, 0.1524],
    up: [0.0633, 0.9097, -0.4105],
    radii: [0.0744, 0.104],
    tilt: 0.3951,
    shine: [0.004, 0.036],
  },
] as const;

/** Segundos do começo do ataque até o tiro sair da boca. */
export const FIRE_AT = 0.42;
