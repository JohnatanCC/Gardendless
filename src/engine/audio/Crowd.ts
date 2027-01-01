/** Segundos em que dois sons iguais são ouvidos como um só. */
const SAME_INSTANT = 0.05;
/** Cópias do mesmo som que tocam juntas. */
const MAX_COPIES = 5;
/** Quanto cada cópia já tocando abaixa a seguinte. */
const CROWDING = 0.4;

/** Segura os sons repetidos: dez zumbis mordendo juntos não soam dez vezes mais alto. */
export class Crowd {
  private readonly copies = new Map<string, { start: number; end: number }[]>();

  /** Volume, de 0 a 1, com que mais uma cópia do som entra agora. Zero: não precisa tocar. */
  admit(key: string, now: number, seconds: number) {
    const playing = (this.copies.get(key) ?? []).filter(({ end }) => end > now);
    this.copies.set(key, playing);
    const isEcho = playing.some(({ start }) => now - start < SAME_INSTANT);
    if (isEcho || playing.length >= MAX_COPIES) return 0;
    const gain = 1 / (1 + CROWDING * playing.length);
    playing.push({ start: now, end: now + seconds });
    return gain;
  }
}
