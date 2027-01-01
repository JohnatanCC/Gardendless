/**
 * Medidas tiradas do modelo 3D por `tools/models/alfaceberg/ossos.py`. Se o modelo mudar, elas mudam
 * junto. `radii` é altura e largura, `tilt` é o quanto o olho é torto e `shine` é o lugar do brilho no
 * desenho de referência, com ela olhando para o meio.
 */
export const EYES = [
  {
    center: [-0.0629, 0.4152, 0.338],
    right: [0.9742, 0, 0.2258],
    up: [0.0292, 0.9916, -0.1258],
    radii: [0.1171, 0.0753],
    tilt: -0.14,
    shine: [0.0167, 0.0214],
    shineSize: [0.013, 0.0157],
  },
  {
    center: [0.1212, 0.4817, 0.3114],
    right: [0.9384, 0, -0.3456],
    up: [-0.1133, 0.9447, -0.3077],
    radii: [0.1388, 0.0937],
    tilt: -0.02,
    shine: [-0.0134, 0.004],
    shineSize: [0.0154, 0.0191],
  },
] as const;

/** Segundos do começo do ataque até ela estourar. */
export const BURST_AT = 0.3;
