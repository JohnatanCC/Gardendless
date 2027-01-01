import { create } from 'zustand';
import { createRandom } from '@/core/random';
import { LEVELS } from '@/content/levels';
import { getSpecies } from '@/content/plants';
import { getScenario } from '@/content/scenarios';
import { getZombie } from '@/content/zombies';
import { Battle } from '@/domain/battle/Battle';
import type { BattleStatus, BeltCard, SunDrop } from '@/domain/battle/types';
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
  belt: readonly BeltCard[];
  status: BattleStatus;
  /** Carta escolhida, esperando um quadrado. */
  card: string | null;
  /** A pá está na mão, esperando uma planta. */
  digging: boolean;
  paused: boolean;
  /** As últimas plantas escolhidas, para a próxima escolha já começar com elas. */
  hand: readonly string[];
  /** Quantas ondas enormes já começaram. */
  hugeWaves: number;
  /** A onda enorme que está chegando é a última. */
  lastWave: boolean;
  /** Os zumbis não baixaram, então a fase não tem como começar. */
  loadFailed: boolean;

  start(levelId: string): void;
  /** Começa a fase com as plantas escolhidas. */
  begin(cards: readonly string[]): void;
  retry(): void;
  leave(): void;
  pickCard(speciesId: string | null): void;
  /** Pega ou devolve a pá. */
  toggleShovel(): void;
  togglePause(): void;
  /** Avisa que `battle` não carregou. Uma partida que já ficou para trás não conta. */
  failLoading(battle: Battle): void;
}

const NOTHING = {
  battle: null,
  sun: 0,
  plants: [],
  drops: [],
  belt: [],
  status: 'playing',
  card: null,
  digging: false,
  paused: false,
  hugeWaves: 0,
  lastWave: false,
  loadFailed: false,
} as const;

/** A partida. Nada daqui vai para o save do jardim, que fica como estava. */
export const useBattle = create<BattleState>()((set, get) => ({
  ...NOTHING,
  run: 0,
  hand: [],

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
    const { sun, plants, drops, belt, status } = battle;
    battle.events.on('changed', () => {
      if (get().battle !== battle) return;
      set({
        sun: battle.sun,
        plants: battle.plants,
        drops: battle.drops,
        belt: battle.belt,
        status: battle.status,
      });
    });
    battle.events.on('hugeWave', ({ last }) =>
      set(({ hugeWaves }) => ({ hugeWaves: hugeWaves + 1, lastWave: last })),
    );
    battle.events.on('finished', ({ won }) => {
      if (won) useProgress.getState().markWon(levelId);
    });
    set({ ...NOTHING, battle, run: get().run + 1, sun, plants, drops, belt, status });
  },
  begin(cards) {
    get().battle?.begin(cards);
    if (get().status === 'playing') set({ hand: cards });
  },
  retry() {
    const { battle, start } = get();
    if (battle) start(battle.level.id);
  },
  leave: () => set({ ...NOTHING, run: get().run + 1 }),
  // a mão segura uma coisa por vez: uma carta ou a pá
  pickCard: (card) => set({ card, digging: false }),
  toggleShovel: () =>
    set(({ digging, status }) => ({ digging: !digging && status === 'playing', card: null })),
  togglePause: () => set(({ paused }) => ({ paused: !paused })),
  failLoading(battle) {
    if (get().battle === battle) set({ loadFailed: true, card: null });
  },
}));
