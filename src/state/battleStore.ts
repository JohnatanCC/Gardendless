import { create } from 'zustand';
import { createRandom } from '@/core/random';
import { LEVELS } from '@/content/levels';
import { getSpecies } from '@/content/plants';
import { getScenario } from '@/content/scenarios';
import { getZombie } from '@/content/zombies';
import { Battle } from '@/domain/battle/Battle';
import type { BattleStatus, SunDrop } from '@/domain/battle/types';
import type { PlacedPlant } from '@/domain/types';
import { useProgress } from './progressStore';

interface BattleState {
  /** As regras da fase em andamento, ou `null` quando a pessoa está no jardim. */
  battle: Battle | null;
  /** Muda a cada partida, para o mundo 3D começar do zero. */
  run: number;
  // cópia do que a tela mostra
  sun: number;
  plants: readonly PlacedPlant[];
  drops: readonly SunDrop[];
  status: BattleStatus;
  /** Carta escolhida, esperando um quadrado. */
  card: string | null;
  paused: boolean;
  /** Quantas ondas enormes já começaram. */
  hugeWaves: number;

  start(levelId: string): void;
  retry(): void;
  leave(): void;
  pickCard(speciesId: string | null): void;
  togglePause(): void;
}

const NOTHING = {
  battle: null,
  sun: 0,
  plants: [],
  drops: [],
  status: 'playing',
  card: null,
  paused: false,
  hugeWaves: 0,
} as const;

/** A partida. Nada daqui vai para o save do jardim, que fica como estava. */
export const useBattle = create<BattleState>()((set, get) => ({
  ...NOTHING,
  run: 0,

  start(levelId) {
    const level = LEVELS.find(({ id }) => id === levelId);
    if (!level) throw new Error(`Fase desconhecida: "${levelId}".`);
    const battle = new Battle({
      level,
      map: getScenario(level.scenarioId),
      findPlant: getSpecies,
      findZombie: getZombie,
      random: createRandom(Date.now()),
    });
    const { sun, plants, drops, status } = battle;
    battle.events.on('changed', () => {
      if (get().battle !== battle) return;
      set({
        sun: battle.sun,
        plants: battle.plants,
        drops: battle.drops,
        status: battle.status,
      });
    });
    battle.events.on('hugeWave', () => set(({ hugeWaves }) => ({ hugeWaves: hugeWaves + 1 })));
    battle.events.on('finished', ({ won }) => {
      if (won) useProgress.getState().markWon(levelId);
    });
    set({ ...NOTHING, battle, run: get().run + 1, sun, plants, drops, status });
  },
  retry() {
    const { battle, start } = get();
    if (battle) start(battle.level.id);
  },
  leave: () => set({ ...NOTHING, run: get().run + 1 }),
  pickCard: (card) => set({ card }),
  togglePause: () => set(({ paused }) => ({ paused: !paused })),
}));
