import { create } from 'zustand';
import type { MenuSpot } from '@/engine/menu/spot';
import { STRESS_PLANTS } from './stressTest';

/** Os lugares fora das fases e do almanaque. */
export type Screen = 'menu' | 'levels' | 'garden';

interface ScreenState {
  screen: Screen;
  /** A lápide sob o mouse ou com o foco do teclado. */
  hot: string | null;
  /** As partes clicáveis da cena do menu. */
  spots: readonly MenuSpot[];
  setHot(hot: string | null): void;
}

export const useScreen = create<ScreenState>()((set) => ({
  // o teste de carga vai direto para o jardim
  screen: STRESS_PLANTS ? 'garden' : 'menu',
  hot: null,
  spots: [],
  setHot: (hot) => set({ hot }),
}));
