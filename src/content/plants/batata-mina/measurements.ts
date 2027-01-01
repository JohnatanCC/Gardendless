/**
 * Medidas tiradas do modelo 3D por `tools/models/batata-mina/ossos.py`. Se o modelo mudar, elas mudam
 * junto. `radii` é altura e largura, `tilt` é o quanto o olho é torto e `shine` é o lugar do brilho no
 * original, com ela olhando para o meio.
 */
export const EYES = [
  {
    center: [-0.1087, 0.2079, 0.2068],
    right: [0.9081, 0, 0.4188],
    up: [0.2256, 0.8425, -0.4892],
    radii: [0.0759, 0.0579],
    tilt: -0.0077,
    shine: [0.0103, 0.0204],
  },
  {
    center: [0.0965, 0.2268, 0.1985],
    right: [0.9245, 0, -0.3811],
    up: [-0.2308, 0.7957, -0.5599],
    radii: [0.1084, 0.0691],
    tilt: -0.3637,
    shine: [-0.015, 0.0311],
  },
] as const;

/** Segundos do começo do ataque até a explosão. */
export const BOOM_AT = 0.3;
/** Enterrada, o corpo encolhe e desce para trás das pedras, e só o botão aparece no tamanho normal. */
export const BURIED = { size: 0.34, down: 0.05 };
