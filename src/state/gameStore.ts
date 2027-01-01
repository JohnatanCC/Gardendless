import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { findSpecies } from '@/content/plants';
import { getScenario, SCENARIOS } from '@/content/scenarios';
import { ALMANAC_SCENARIOS } from '@/content/scenarios/almanaque';
import { MENU_SCENARIOS } from '@/content/scenarios/menu';
import type { ScenarioDefinition, ScenarioShot } from '@/content/scenarios/types';
import { terrainAt } from '@/domain/grid';
import { deliverNewPlants, restorePlants } from '@/domain/save';
import type { Cell, PlacedPlant, PlantAction } from '@/domain/types';
import { useAlmanac } from './almanacStore';
import { useBattle } from './battleStore';
import { useScreen } from './screenStore';
import { crowdedGarden, STRESS_PLANTS } from './stressTest';

export type CameraView = ScenarioShot | 'close';

export interface Speech {
  plantId: string;
  text: string;
  seconds: number;
}

/** O jardim em si. Só isto vai para o save. */
interface SavedState {
  scenarioId: string;
  plants: PlacedPlant[];
  soundOn: boolean;
  /** Espécies que este jardim já recebeu, para uma planta nova ser entregue uma vez só. */
  known: string[];
}

/** O que os jardins salvos antes de existir `known` já tinham. */
const FIRST_SPECIES = ['emaranhalga-lancadora', 'dispara-ervilha-solar'];

/** O que vale só enquanto a página está aberta. */
interface SessionState {
  selectedId: string | null;
  /** `null` quando a pessoa girou a câmera por conta própria. */
  view: CameraView | null;
  slowMotion: boolean;
  actions: Record<string, PlantAction>;
  speech: Speech | null;
  /** Retrato de cada espécie, tirado do modelo 3D. */
  portraits: Record<string, string>;
  /** As plantas de corpo inteiro, para a que está na mão durante uma fase. */
  figures: Record<string, string>;
}

interface GameActions {
  select(plantId: string): void;
  movePlant(plantId: string, cell: Cell): void;
  setView(view: CameraView | null): void;
  toggleSlowMotion(): void;
  toggleSound(): void;
  setAction(plantId: string, action: PlantAction): void;
  setSpeech(speech: Speech | null): void;
  setPortrait(speciesId: string, image: string): void;
  setFigure(speciesId: string, image: string): void;
}

export type GameState = SavedState & SessionState & GameActions;

const newGarden = (scenario: ScenarioDefinition): PlacedPlant[] =>
  scenario.starters.map(({ speciesId, cell }, i) => ({
    id: `${speciesId}-${i + 1}`,
    speciesId,
    cell,
    landCell: cell,
  }));

const starterIds = ({ starters }: ScenarioDefinition) => starters.map(({ speciesId }) => speciesId);

const firstScenario = SCENARIOS[0];
const firstGarden = STRESS_PLANTS
  ? crowdedGarden(firstScenario, STRESS_PLANTS)
  : newGarden(firstScenario);

/** No teste de carga nada é lido nem gravado, para não estragar o jardim da pessoa. */
const nowhere = { getItem: () => null, setItem() {}, removeItem() {} };

export const useGame = create<GameState>()(
  persist(
    (set) => ({
      scenarioId: firstScenario.id,
      plants: firstGarden,
      soundOn: true,
      known: starterIds(firstScenario),

      selectedId: firstGarden[0]?.id ?? null,
      view: 'scene',
      slowMotion: false,
      actions: {},
      speech: null,
      portraits: {},
      figures: {},

      select: (selectedId) => set({ selectedId }),
      movePlant: (plantId, cell) =>
        set(({ plants, scenarioId, view }) => {
          const dry = terrainAt(getScenario(scenarioId), cell) === 'land';
          return {
            plants: plants.map((plant) =>
              plant.id === plantId
                ? { ...plant, cell, landCell: dry ? cell : plant.landCell }
                : plant,
            ),
            // quem estava olhando a piscina quer ver a planta que acabou de mudar
            view: view === 'pool' ? 'close' : view,
          };
        }),
      setView: (view) => set({ view }),
      toggleSlowMotion: () => set(({ slowMotion }) => ({ slowMotion: !slowMotion })),
      toggleSound: () => set(({ soundOn }) => ({ soundOn: !soundOn })),
      setAction: (plantId, action) =>
        set(({ actions }) => ({ actions: { ...actions, [plantId]: action } })),
      setSpeech: (speech) => set({ speech }),
      setPortrait: (speciesId, image) =>
        set(({ portraits }) => ({ portraits: { ...portraits, [speciesId]: image } })),
      setFigure: (speciesId, image) =>
        set(({ figures }) => ({ figures: { ...figures, [speciesId]: image } })),
    }),
    {
      name: 'gardendless',
      // mudou o formato do save? aumente a versão e trate a antiga em `migrate`
      version: 2,
      migrate: (saved, version) =>
        version < 2 ? { ...(saved as SavedState), known: FIRST_SPECIES } : (saved as SavedState),
      storage: createJSONStorage(() => (STRESS_PLANTS ? nowhere : localStorage)),
      partialize: ({ scenarioId, plants, soundOn, known }): SavedState => ({
        scenarioId,
        plants,
        soundOn,
        known,
      }),
      merge: (saved, current) => {
        if (STRESS_PLANTS) return current;
        const { scenarioId, plants, soundOn, known = [] } = (saved ?? {}) as Partial<SavedState>;
        const scenario = getScenario(scenarioId ?? firstScenario.id);
        const restored = restorePlants(plants, scenario, findSpecies);
        const garden = restored.length
          ? deliverNewPlants(restored, scenario, scenario.starters, known)
          : newGarden(scenario);
        return {
          ...current,
          scenarioId: scenario.id,
          plants: garden,
          selectedId: garden[0]?.id ?? null,
          soundOn: soundOn ?? current.soundOn,
          known: [...new Set([...known, ...starterIds(scenario)])],
        };
      },
    },
  ),
);

export const useSelectedPlant = () =>
  useGame(({ plants, selectedId }) => plants.find((plant) => plant.id === selectedId));
/** O cenário em cena: o do almanaque aberto, o da fase, o do menu ou o jardim da pessoa. */
export function useScenario() {
  const gardenId = useGame(({ scenarioId }) => scenarioId);
  const battleId = useBattle(({ battle }) => battle?.level.scenarioId);
  const page = useAlmanac((state) => state.page);
  const screen = useScreen((state) => state.screen);
  if (page) return ALMANAC_SCENARIOS[page];
  if (!battleId && screen !== 'garden') return MENU_SCENARIOS[screen];
  return getScenario(battleId ?? gardenId);
}
const NO_PLANTS: readonly PlacedPlant[] = [];
/** As plantas que enfeitam o menu. Não são as do jardim da pessoa. */
const MENU_PLANTS = newGarden(MENU_SCENARIOS.menu).map((plant) => ({
  ...plant,
  id: `menu-${plant.id}`,
}));
/** As plantas em cena. */
export function usePlants(): readonly PlacedPlant[] {
  const garden = useGame(({ plants }) => plants);
  const inBattle = useBattle(({ battle, plants }) => (battle ? plants : null));
  const screen = useScreen((state) => state.screen);
  const around = { garden, menu: MENU_PLANTS, levels: NO_PLANTS }[screen];
  // no almanaque, quem está em cena é só o personagem da página
  return useAlmanac((state) => state.page) ? NO_PLANTS : (inBattle ?? around);
}
