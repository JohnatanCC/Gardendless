/**
 * Medidas tiradas do modelo 3D por `tools/models/noz/ossos.py`. Se o modelo mudar, elas mudam junto.
 * `pupil` é para onde ela olha parada: no original, um olho aponta para o outro.
 */
export const EYES = [
  {
    center: [-0.1322, 0.6148, 0.2986],
    right: [0.9618, 0, 0.2736],
    up: [0.0865, 0.9488, -0.3039],
    radii: [0.1182, 0.1156],
    pupil: [0.05, 0.012],
  },
  {
    center: [0.1437, 0.6194, 0.2902],
    right: [0.9359, 0, -0.3522],
    up: [-0.1197, 0.9404, -0.3182],
    radii: [0.0979, 0.0945],
    pupil: [-0.05, 0.008],
  },
] as const;

/** Segundos do começo da animação até ela bater no chão. */
export const STOMP_AT = 0.44;
