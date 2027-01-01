/**
 * Medidas tiradas do modelo 3D por `tools/models/repolho-pulta/ossos.py`. Se o modelo mudar, elas mudam
 * junto. `shine` é o lugar do brilho no original, com ele olhando para o meio.
 */
export const EYES = [
  {
    center: [-0.1473, 0.3205, 0.3578],
    right: [0.8127, 0, 0.5827],
    up: [0.1588, 0.9621, -0.2215],
    radii: [0.0814, 0.0719],
    shine: [0.0354, 0.0071],
  },
  {
    center: [0.0083, 0.3125, 0.4076],
    right: [0.9991, 0, -0.0432],
    up: [-0.0119, 0.961, -0.2762],
    radii: [0.0672, 0.0655],
    shine: [-0.029, 0.0074],
  },
] as const;

/** Raio do repolho que fica na concha. */
export const CABBAGE_RADIUS = 0.17;
/** Segundos do começo do ataque até o repolho sair da concha, e até brotar outro. */
export const THROW = { windUp: 0.02, release: 0.62, regrow: 1.33 };
