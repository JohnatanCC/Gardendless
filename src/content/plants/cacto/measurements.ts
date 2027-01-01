/**
 * Medidas tiradas do modelo 3D por `tools/models/cacto/ossos.py`. Se o modelo mudar, elas mudam junto.
 */
/** Centro da abertura do tubo, que aponta direto para a frente. */
export const MOUTH = [0, 0.7596, 0.4303] as const;

export const EYES = [
  { center: [-0.1292, 0.871, 0.0796], iris: [-0.0848, 0.8827] },
  { center: [0.0897, 0.8746, 0.0747], iris: [0.0877, 0.881] },
] as const;

/** Altura das pálpebras de cima com o olho aberto e fechado. */
export const LID = { open: 0.908, shut: 0.843 };

/** Segundos do começo do ataque até o espinho sair da boca. */
export const FIRE_AT = 0.46;
/** Quanto a cabeça sobe para alcançar quem voa, e a altura do tronco que estica até ela. */
export const STRETCHED = 0.78;
export const TRUNK = 0.56;
/** Quanto o corpo desce para ficar só o topo da cabeça de fora. */
export const BURIED = 0.69;
