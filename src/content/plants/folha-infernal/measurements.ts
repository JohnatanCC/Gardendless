/** Medidas tiradas do modelo 3D. `center` é o meio de cada olho, e `shine`, o do brilho branco da pintura. */
export const EYES = [
  { center: [-0.066, 0.196], radii: [0.097, 0.075], shine: [-0.02, 0.212] },
  { center: [0.15, 0.24], radii: [0.085, 0.086], shine: [0.105, 0.22] },
] as const;

/** Segundos do começo do ataque até as folhas se abrirem, até o tornado sair e até elas se fecharem. */
export const OPEN_AT = 0.5;
export const FIRE_AT = 1;
export const CLOSE_AT = 1.62;
/** Quadrados por segundo do tornado. */
export const TORNADO_SPEED = 4;
/** Segundos que cada ponto do caminho fica em chamas. */
export const BURN_TIME = 3;
