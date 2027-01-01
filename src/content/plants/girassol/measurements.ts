/**
 * Medidas tiradas do modelo 3D por `tools/models/girassol/ossos.py`. Se o modelo mudar, elas mudam
 * junto.
 */
export const FACE = [0.011, 0.5978, 0.176] as const;

/** Olho do lado direito dele e do lado esquerdo. */
export const EYES = [
  {
    center: [-0.0997, 0.6805, 0.1542],
    right: [0.9632, 0, 0.2687],
    up: [0.0712, 0.9643, -0.2551],
    radii: [0.0718, 0.0429],
    tilt: -0.2129,
  },
  {
    center: [0.1232, 0.689, 0.1525],
    right: [0.9613, 0, -0.2754],
    up: [-0.0816, 0.9551, -0.2847],
    radii: [0.0789, 0.0531],
    tilt: -0.0441,
  },
] as const;

/** Segundos do começo da animação até o sol sair. As regras da batalha usam o mesmo. */
export const SUN_AT = 0.6;
