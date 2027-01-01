/**
 * Medidas tiradas do modelo 3D por `tools/models/duplaervilha/ossos.py`. Se o modelo mudar, elas mudam
 * junto.
 */
export const MOUTH = {
  /** Centro da abertura do tubo. */
  center: [-0.0293, 0.4878, 0.385],
  /** Para onde o tubo aponta. */
  direction: [0, -0.2729, 0.962],
} as const;

/** `shine` é o lugar do brilho no original, com ela olhando para o meio. */
export const EYES = [
  {
    center: [-0.2128, 0.5704, 0.2184],
    right: [0.6744, 0, 0.7384],
    up: [0.0501, 0.9977, -0.0458],
    radii: [0.075, 0.0666],
    shine: [-0.0066, 0.0434],
  },
  {
    center: [-0.0486, 0.6427, 0.2943],
    right: [0.9728, 0, 0.2315],
    up: [0.0797, 0.9389, -0.3349],
    radii: [0.0693, 0.0998],
    shine: [-0.0293, 0.0139],
  },
] as const;

/** Segundos do começo do ataque até a primeira ervilha sair da boca, e dela até a segunda. */
export const FIRE_AT = 0.42;
export const GAP = 0.26;
