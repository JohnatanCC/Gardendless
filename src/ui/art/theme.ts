/** Cor do traço de todo o HUD. */
export const HUD_INK = '#2a1710';

export interface PlaqueTheme {
  top: string;
  bottom: string;
  /** Lateral da placa, que aparece embaixo e dá o relevo. */
  side: string;
  text: string;
}

export const THEMES = {
  orange: { top: '#ffd266', bottom: '#f58a1f', side: '#a3480b', text: '#fff' },
  green: { top: '#a6ea57', bottom: '#3fa82d', side: '#1d691b', text: '#fff' },
  red: { top: '#ff9f7d', bottom: '#dc473d', side: '#8b2020', text: '#fff' },
  blue: { top: '#83e3f5', bottom: '#2795cd', side: '#14587f', text: '#fff' },
  wood: { top: '#dd9b62', bottom: '#9a5a34', side: '#5a2f1a', text: '#fff' },
  paper: { top: '#fff6da', bottom: '#ecd5a0', side: '#a07c46', text: '#5b3418' },
} satisfies Record<string, PlaqueTheme>;

export type ThemeName = keyof typeof THEMES;
