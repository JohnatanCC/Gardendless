import type { BattleLevel, Wave } from '@/domain/battle/types';

/** Vagas de plantas em cada fase. */
export const CARD_SLOTS = 5;

const group = (count: number, id: string) => Array.from({ length: count }, () => id);

/** Uma onda: segundo em que entra, zumbis comuns e zumbis de vaso. */
const wave = (at: number, common: number, pots = 0): Wave => ({
  at,
  zombies: [...group(common, 'zumbi-comum'), ...group(pots, 'zumbi-de-vaso')],
});
const hugeWave = (at: number, common: number, pots = 0): Wave => ({
  ...wave(at, common, pots),
  huge: true,
});

const dayGarden = (number: number, waves: readonly Wave[]): BattleLevel => ({
  id: `jardim-${number}`,
  name: `Jardim de dia ${number}`,
  scenarioId: 'jardim-de-dia',
  cards: ['dispara-ervilha-solar', 'emaranhalga-lancadora', 'carnivora'],
  startingSun: 150,
  skySun: { amount: 25, every: 9 },
  waves,
});

/** Todas as fases, na ordem. A dificuldade sobe com mais zumbis e, da 3 em diante, com vasos. */
export const LEVELS: readonly BattleLevel[] = [
  dayGarden(1, [
    wave(22, 1),
    wave(40, 1),
    wave(55, 1),
    wave(68, 2),
    wave(82, 2),
    wave(95, 2),
    hugeWave(112, 5),
  ]),
  dayGarden(2, [
    wave(20, 1),
    wave(36, 1),
    wave(50, 2),
    wave(63, 2),
    wave(76, 3),
    wave(89, 3),
    wave(102, 3),
    hugeWave(120, 8),
  ]),
  dayGarden(3, [
    wave(20, 1),
    wave(35, 2),
    wave(49, 1, 1),
    wave(62, 3),
    hugeWave(76, 4, 2),
    wave(94, 2, 1),
    wave(107, 3, 1),
    wave(120, 3, 2),
    hugeWave(138, 6, 4),
  ]),
  dayGarden(4, [
    wave(19, 1),
    wave(33, 2),
    wave(46, 2, 1),
    wave(58, 2, 2),
    hugeWave(72, 5, 3),
    wave(89, 3, 2),
    wave(101, 3, 3),
    wave(113, 3, 3),
    wave(125, 4, 3),
    hugeWave(143, 7, 6),
  ]),
  dayGarden(5, [
    wave(18, 1),
    wave(30, 2),
    wave(42, 2, 1),
    wave(54, 2, 2),
    hugeWave(67, 5, 4),
    wave(83, 3, 3),
    wave(95, 3, 4),
    hugeWave(108, 5, 6),
    wave(124, 4, 4),
    wave(136, 4, 5),
    wave(148, 4, 5),
    hugeWave(166, 7, 10),
  ]),
];

/** A fase que vem depois, se houver. */
export const levelAfter = (levelId: string): BattleLevel | undefined =>
  LEVELS[LEVELS.findIndex(({ id }) => id === levelId) + 1];
