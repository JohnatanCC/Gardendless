import type { BattleStatus } from '@/domain/battle/types';
import type { Music } from '@/engine/audio/AudioEngine';
import { LEVELS } from '../levels';

const FOLDER = 'battle/music';
/** As músicas do dia, que se revezam de uma fase para a outra. */
const DAY: readonly Music[] = ['day-a', 'day-b'].map((name) => ({
  file: `${FOLDER}/${name}.mp3`,
  volume: 0.42,
  loop: true,
}));
/** No menu e nas lápides. É a mesma da primeira fase, que então continua sem recomeçar. */
export const MENU_MUSIC = DAY[0];
const VICTORY: Music = { file: `${FOLDER}/victory.mp3`, volume: 0.36, loop: false };

/** O que toca em cada momento da fase. Quem perde ouve só o som da derrota. */
export function musicFor(levelId: string, status: BattleStatus): Music | null {
  if (status === 'won') return VICTORY;
  if (status === 'lost') return null;
  return DAY[
    Math.max(
      0,
      LEVELS.findIndex(({ id }) => id === levelId),
    ) % DAY.length
  ];
}
