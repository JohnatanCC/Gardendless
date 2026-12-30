/**
 * Medidas tiradas do modelo 3D quando ele foi preparado. Se o modelo mudar, elas mudam junto.
 */
export const MOUTH = {
  /** Centro da abertura do tubo. */
  center: [0.22866, 0.5776, 0.25289],
  /** Para onde o tubo aponta. */
  direction: [0.50009, -0.37166, 0.78216],
  /** Rotação entre o modelo e o tubo, linha por linha. No tubo, o z entra na boca. */
  basis: [
    [0.84251, -0.2002, -0.50009],
    [0.0, -0.92837, 0.37166],
    [-0.53867, -0.31313, -0.78216],
  ],
} as const;

/** Direção do rosto dentro do modelo, em radianos. */
export const FACE_YAW = 0.56886;

/** Olhos, em unidades da pintura do rosto. */
export const EYES = {
  list: [
    {
      center: [-12.80308, -1.72818],
      radii: [7.92384, 6.29539],
      tilt: -1.50392,
      shine: { center: [-12.33285, -0.03346], radii: [2.16711, 3.08806] },
    },
    {
      center: [2.77393, 3.83783],
      radii: [8.91449, 7.35234],
      tilt: -1.71771,
      shine: { center: [0.35184, 3.07416], radii: [2.09344, 2.75385] },
    },
  ],
} as const;

/** Velocidade do tiro, em quadrados por segundo. As regras da batalha usam a mesma. */
export const SHOT_SPEED = 5.7;
