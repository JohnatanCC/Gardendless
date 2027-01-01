import { gramado } from './gramado';
import { DAY_GARDENS } from './jardim-de-dia';
import type { ScenarioDefinition } from './types';

/** Todos os jardins. O primeiro é onde o jogo começa. */
export const SCENARIOS: readonly ScenarioDefinition[] = [gramado, ...DAY_GARDENS];

export const getScenario = (id: string): ScenarioDefinition =>
  SCENARIOS.find((scenario) => scenario.id === id) ?? SCENARIOS[0];
