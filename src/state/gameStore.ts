import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { findSpecies } from '@/content/plants';
import { getScenario, SCENARIOS } from '@/content/scenarios';
import type { ScenarioDefinition, ScenarioShot } from '@/content/scenarios/types';
import { terrainAt } from '@/domain/grid';
import { restorePlants } from '@/domain/save';
import type { Cell, PlacedPlant, PlantAction } from '@/domain/types';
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
}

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
}

export type GameState = SavedState & SessionState & GameActions;

const newGarden = (scenario: ScenarioDefinition): PlacedPlant[] =>
  scenario.starters.map(({ speciesId, cell }, i) => ({
    id: `${speciesId}-${i + 1}`,
    speciesId,
    cell,
    landCell: cell,
  }));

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

      selectedId: firstGarden[0]?.id ?? null,
      view: 'scene',
      slowMotion: false,
      actions: {},
      speech: null,
      portraits: {},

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
    }),
    {
      name: 'gardendless',
      // mudou o formato do save? aumente a versão e trate a antiga em `migrate`
      version: 1,
      storage: createJSONStorage(() => (STRESS_PLANTS ? nowhere : localStorage)),
      partialize: ({ scenarioId, plants, soundOn }): SavedState => ({
        scenarioId,
        plants,
        soundOn,
      }),
      merge: (saved, current) => {
        if (STRESS_PLANTS) return current;
        const { scenarioId, plants, soundOn } = (saved ?? {}) as Partial<SavedState>;
        const scenario = getScenario(scenarioId ?? firstScenario.id);
        const restored = restorePlants(plants, scenario, findSpecies);
        const garden = restored.length ? restored : newGarden(scenario);
        return {
          ...current,
          scenarioId: scenario.id,
          plants: garden,
          selectedId: garden[0]?.id ?? null,
          soundOn: soundOn ?? current.soundOn,
        };
      },
    },
  ),
);

export const useSelectedPlant = () =>
  useGame(({ plants, selectedId }) => plants.find((plant) => plant.id === selectedId));
export const useScenario = () => useGame(({ scenarioId }) => getScenario(scenarioId));
