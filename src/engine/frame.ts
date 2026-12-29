/** Um passo do jogo. `dt` já vem com a câmera lenta aplicada. */
export interface Frame {
  dt: number;
  /** Tempo de jogo acumulado, em segundos. */
  time: number;
}

/** Valor compartilhado com os shaders: mudar `value` atualiza todos de uma vez. */
export interface Uniform<T> {
  value: T;
}
