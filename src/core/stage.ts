/** Mais larga do que isto, a tela é ultrawide. Os celulares deitados também são compridos, mas baixos. */
const ULTRAWIDE = 2.1;
const LOWEST = 700;
/** O formato do jogo dentro de uma tela ultrawide. */
const WIDEST = 16 / 9;

interface Size {
  width: number;
  height: number;
}

/**
 * O pedaço da janela que o jogo ocupa. Quase sempre é a janela inteira; em tela ultrawide, ele fica no meio,
 * para não ficar enorme nem pesar mais, e sobram as laterais (`ui/Stage.tsx`).
 */
export function fitStage({ width, height }: Size) {
  const isTooWide = height >= LOWEST && width / height > ULTRAWIDE;
  const wide = isTooWide ? Math.round(height * WIDEST) : width;
  return { left: Math.floor((width - wide) / 2), width: wide, height };
}

/** O espaço do jogo agora. Toda conta de tela parte daqui, e não de `innerWidth`. */
export const stage = () => fitStage({ width: innerWidth, height: innerHeight });
