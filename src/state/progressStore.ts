import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface ProgressState {
  /** Ids das fases já vencidas. */
  won: readonly string[];
  markWon(levelId: string): void;
}

/** O que a pessoa já venceu. Fica em um save só dele, longe do save do jardim. */
export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      won: [],
      markWon: (levelId) => set(({ won }) => ({ won: [...new Set([...won, levelId])] })),
    }),
    { name: 'gardendless-fases', version: 1, partialize: ({ won }) => ({ won }) },
  ),
);
