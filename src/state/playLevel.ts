import { useBattle } from './battleStore';
import { useGame } from './gameStore';

/** Leva a pessoa para o gramado da fase. */
export function playLevel(levelId: string) {
  useBattle.getState().start(levelId);
  useGame.getState().setView('battle');
}
