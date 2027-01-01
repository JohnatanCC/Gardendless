/**
 * Medidas tiradas do modelo 3D por `tools/models/pimenta-fantasma/ossos.py`. Se o modelo mudar, elas mudam
 * junto. `radii` é altura e largura, e `tilt` é o quanto o olho é torto.
 */
export const EYES = [
  {
    center: [-0.0425, 0.6185, 0.2396],
    right: [0.9879, 0, 0.1553],
    up: [-0.0166, 0.9943, 0.1054],
    radii: [0.0901, 0.0649],
    tilt: 0,
  },
  {
    center: [0.1069, 0.6331, 0.2225],
    right: [0.9124, 0, -0.4093],
    up: [0.0283, 0.9976, 0.0632],
    radii: [0.1108, 0.0648],
    tilt: -0.0698,
  },
] as const;

/** O bocão que abre por cima do sorriso enquanto ela suga. `radii` é largura e altura. */
export const MAW = { center: [0.025, 0.452], radii: [0.132, 0.112] } as const;

/** Segundos do começo do ataque até ela explodir. */
export const BOOM_AT = 0.3;
/** Segundos da contagem de quem não encheu a tempo. */
export const FUSE = 4;
