/**
 * Medidas tiradas do modelo 3D por `tools/models/dispara-ervilha/ossos.py`. Se o modelo mudar, elas
 * mudam junto.
 */
export const MOUTH = {
  /** Centro da abertura do tubo. */
  center: [0, 0.5016, 0.5005],
  /** Para onde o tubo aponta. */
  direction: [0, -0.2, 0.9798],
} as const;

/** Olho do lado direito dela, o do meio e o do lado esquerdo. */
export const EYES = [
  {
    center: [-0.2137, 0.6171, 0.2255],
    right: [0.5982, 0, 0.8014],
    up: [0.1541, 0.9813, -0.115],
    radii: [0.099, 0.0886],
    tilt: -0.524,
  },
  {
    center: [-0.0014, 0.6759, 0.2992],
    right: [1, 0, 0.0059],
    up: [0.0025, 0.9028, -0.4301],
    radii: [0.1128, 0.0913],
    tilt: 0,
  },
  {
    center: [0.2137, 0.6127, 0.2266],
    right: [0.6008, 0, -0.7994],
    up: [-0.1409, 0.9844, -0.1059],
    radii: [0.1029, 0.0864],
    tilt: 0.5326,
  },
] as const;

/** Segundos do começo do ataque até a ervilha sair da boca. */
export const FIRE_AT = 0.42;
