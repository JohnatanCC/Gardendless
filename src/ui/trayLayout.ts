/** Largura até onde a tábua fica deitada, igual à de `hud.css`. */
const PHONE = 620;
/** Cartão com o espaço, e a borda da tábua, em pixels. */
const CARD_WIDTH = 119;
const CARD_HEIGHT = 127;
const BORDER = 28;
/** Altura dos botões de cima e de baixo, com folga. */
const BUTTONS = 140;

/** Cartões por fila da tábua e o tamanho dela, para caber na tela sem cobrir os botões. */
export function trayLayout({ width, height }: { width: number; height: number }, cards: number) {
  if (width <= PHONE) {
    const lane = Math.min(6, cards);
    return { lane, fit: Math.min(0.74, (width - 24) / (lane * CARD_WIDTH + BORDER)) };
  }
  const room = height - BUTTONS;
  const lane = Math.min(cards, Math.max(4, Math.floor((room - 65) / CARD_HEIGHT)));
  const largest = height <= 640 ? 0.78 : 1;
  return { lane, fit: Math.min(largest, room / (lane * CARD_HEIGHT + BORDER)) };
}
