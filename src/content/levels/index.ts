import type { BattleLevel, Conveyor, Wave } from '@/domain/battle/types';
import { PLANTS } from '../plants';

/** Quantas plantas a pessoa leva para a fase. */
export const CARD_SLOTS = 5;

/** Todas as plantas do jogo, da mais barata para a mais cara. */
const EVERY_PLANT = PLANTS.toSorted((a, b) => a.battle.cost - b.battle.cost).map(({ id }) => id);

/** Os nomes curtos dos zumbis nas ondas. Entram nesta ordem: a bandeira puxa e os grandes vêm atrás. */
const KINDS = {
  bandeira: 'zumbi-bandeira',
  padrao: 'zumbi-basico',
  zumbinho: 'zumbinho',
  saltador: 'zumbi-saltador',
  vaso: 'zumbi-de-vaso',
  balde: 'zumbi-de-balde',
  porta: 'zumbi-porta',
  balao: 'zumbi-do-balao',
  gigante: 'gigante',
  chefao: 'es-garg-ot',
} as const;
type Kind = keyof typeof KINDS;
type Group = Partial<Record<Kind, number>>;

/** Uma onda: segundo em que entra e quantos zumbis de cada tipo. */
const wave = (at: number, group: Group): Wave => ({
  at,
  zombies: (Object.keys(KINDS) as Kind[]).flatMap((kind) =>
    Array.from({ length: group[kind] ?? 0 }, () => KINDS[kind]),
  ),
});
/** Uma grande horda, com aviso, uma bandeira no andamento da fase e sempre um zumbi-bandeira na frente. */
const flag = (at: number, group: Group): Wave => ({
  ...wave(at, { ...group, bandeira: 1 }),
  huge: true,
});

/** Toda fase começa com o sol de um Girassol. Os segundos a mais antes da primeira onda são para ele render. */
const STARTING_SUN = 50;
const PREPARATION = 20;

/**
 * Da fase 3 em diante chegam os zumbis que aguentam mais. A Noz ocupa a vaga da solar, e a Emaranhapulta,
 * mais cara e mais forte, a do Repolho-pulta. A Carnívora entra no lugar da Batata-mina e, da fase 4 em
 * diante, dá a vaga ao Cacto, o único que alcança os zumbis do balão. Da fase 8 em diante, o Repolho-pulta
 * entra no lugar da Dispara-ervilha: o arremesso passa por cima das portas.
 */
const FIRST_HARD_LEVEL = 3;
const FIRST_BALLOON_LEVEL = 4;
const FIRST_DOOR_LEVEL = 8;

/** Cinco plantas que combinam com a fase. Os testes conferem que ela se vence com elas. */
export const suggestedCards = (number: number): readonly string[] => [
  'girassol',
  number < FIRST_DOOR_LEVEL ? 'dispara-ervilha' : 'repolho-pulta',
  number < FIRST_HARD_LEVEL ? 'dispara-ervilha-solar' : 'noz',
  number < FIRST_HARD_LEVEL ? 'repolho-pulta' : 'emaranhalga-lancadora',
  number < FIRST_HARD_LEVEL ? 'batata-mina' : number < FIRST_BALLOON_LEVEL ? 'carnivora' : 'cacto',
];

/** O dia passa ao longo do capítulo. */
const hourOf = (number: number) => {
  if (number <= 4) return 'jardim-de-dia';
  return number <= 7 ? 'jardim-de-dia-tarde' : 'jardim-de-dia-entardecer';
};

const base = (number: number, waves: readonly Wave[]) => ({
  id: `jardim-${number}`,
  name: `Jardim de dia ${number}`,
  scenarioId: hourOf(number),
  waves,
});

/** `every` são os segundos entre um sol do céu, de 25, e o seguinte. O `at` das ondas conta depois do preparo. */
const dayGarden = (number: number, every: number, waves: readonly Wave[]): BattleLevel => ({
  ...base(
    number,
    waves.map((each) => ({ ...each, at: each.at + PREPARATION })),
  ),
  cards: EVERY_PLANT,
  slots: CARD_SLOTS,
  startingSun: STARTING_SUN,
  skySun: { amount: 25, every },
});

/** Fase de esteira: nada de sol nem de escolha, as plantas vêm sozinhas. */
const beltGarden = (number: number, conveyor: Conveyor, waves: readonly Wave[]): BattleLevel => ({
  ...base(number, waves),
  cards: [...new Set(conveyor.cards)],
  conveyor,
  startingSun: 0,
  skySun: { amount: 0, every: 1 },
});

/**
 * Todas as fases, na ordem. Cada uma apresenta no máximo um zumbi novo, e o padrão é sempre o mais comum:
 * 2 zumbinho, 3 vaso, 4 balão, 5 gigante como chefão, 6 saltador, 7 balde, 8 porta. Da 9 em diante eles se misturam,
 * e a 10 fecha com quatro bandeiras, um gigante na terceira e o Es-Garg-Ot na última.
 * O sol do céu cai mais depressa na 1, para aprender, e nas difíceis. Foi medido por simulação: `content.test.ts`
 * acusa se faltar ou sobrar demais, se quem joga devagar perde quase sempre e se a última fase fica fácil.
 */
export const LEVELS: readonly BattleLevel[] = [
  dayGarden(1, 4, [
    wave(22, { padrao: 1 }),
    wave(40, { padrao: 1 }),
    wave(55, { padrao: 1 }),
    wave(68, { padrao: 2 }),
    wave(82, { padrao: 2 }),
    wave(95, { padrao: 2 }),
    flag(112, { padrao: 5 }),
  ]),
  dayGarden(2, 5, [
    wave(20, { padrao: 1 }),
    wave(36, { padrao: 1 }),
    wave(50, { padrao: 2 }),
    wave(63, { padrao: 2 }),
    wave(76, { padrao: 3 }),
    wave(89, { padrao: 2, zumbinho: 1 }),
    wave(102, { padrao: 3 }),
    flag(120, { padrao: 6, zumbinho: 2 }),
  ]),
  dayGarden(3, 5, [
    wave(20, { padrao: 1 }),
    wave(35, { padrao: 1, zumbinho: 2 }),
    wave(49, { padrao: 1, vaso: 1 }),
    wave(62, { padrao: 3 }),
    flag(76, { padrao: 3, zumbinho: 2, vaso: 2 }),
    wave(94, { padrao: 2, vaso: 1 }),
    wave(107, { padrao: 3, vaso: 1 }),
    wave(120, { padrao: 2, zumbinho: 2, vaso: 2 }),
    flag(138, { padrao: 5, zumbinho: 2, vaso: 4 }),
  ]),
  dayGarden(4, 4, [
    wave(19, { padrao: 1 }),
    wave(33, { padrao: 1, zumbinho: 2 }),
    wave(46, { padrao: 2, vaso: 1 }),
    wave(58, { padrao: 2, vaso: 2 }),
    flag(72, { padrao: 4, vaso: 2 }),
    wave(89, { padrao: 2, vaso: 2, balao: 1 }),
    wave(101, { padrao: 2, zumbinho: 2, vaso: 3 }),
    wave(113, { padrao: 3, vaso: 2, balao: 1 }),
    wave(125, { padrao: 4, vaso: 3 }),
    flag(143, { padrao: 5, zumbinho: 1, vaso: 4, balao: 2 }),
  ]),
  dayGarden(5, 3.5, [
    wave(18, { padrao: 1 }),
    wave(30, { padrao: 2 }),
    wave(42, { padrao: 2, vaso: 1 }),
    wave(54, { padrao: 3, vaso: 2 }),
    flag(67, { padrao: 5, vaso: 2 }),
    wave(83, { padrao: 3, vaso: 1, balao: 1 }),
    wave(95, { padrao: 3, zumbinho: 2, vaso: 2 }),
    flag(108, { padrao: 5, zumbinho: 1, vaso: 3 }),
    wave(124, { padrao: 4, vaso: 3, balao: 1 }),
    wave(136, { padrao: 4, vaso: 3 }),
    wave(148, { padrao: 4, zumbinho: 2, vaso: 3 }),
    flag(166, { padrao: 7, vaso: 5, gigante: 1 }),
  ]),
  dayGarden(6, 3.5, [
    wave(19, { padrao: 1 }),
    wave(32, { saltador: 1 }),
    wave(45, { padrao: 2, zumbinho: 1 }),
    wave(57, { padrao: 2, saltador: 1 }),
    flag(71, { padrao: 5, vaso: 2, saltador: 2 }),
    wave(88, { padrao: 3, vaso: 2 }),
    wave(100, { padrao: 2, zumbinho: 2, saltador: 2 }),
    wave(112, { padrao: 3, vaso: 3, balao: 1 }),
    wave(124, { padrao: 3, vaso: 2, saltador: 2 }),
    flag(142, { padrao: 6, zumbinho: 2, vaso: 4, saltador: 3 }),
  ]),
  dayGarden(7, 3.5, [
    wave(19, { padrao: 1 }),
    wave(32, { padrao: 2, zumbinho: 1 }),
    wave(45, { padrao: 1, balde: 1 }),
    wave(58, { padrao: 3, vaso: 1 }),
    flag(72, { padrao: 5, vaso: 2, balde: 1 }),
    wave(89, { padrao: 3, saltador: 2 }),
    wave(101, { padrao: 2, zumbinho: 2, balde: 2 }),
    wave(113, { padrao: 3, vaso: 2, balde: 1 }),
    wave(125, { padrao: 3, saltador: 1, balde: 2 }),
    flag(143, { padrao: 6, zumbinho: 2, vaso: 2, balde: 4 }),
  ]),
  dayGarden(8, 3, [
    wave(18, { padrao: 2 }),
    wave(30, { padrao: 1, saltador: 1 }),
    wave(42, { padrao: 2, porta: 1 }),
    wave(54, { padrao: 2, zumbinho: 1, balde: 1 }),
    flag(67, { padrao: 5, vaso: 2, saltador: 2 }),
    wave(83, { padrao: 3, vaso: 1, balao: 1 }),
    wave(95, { padrao: 3, zumbinho: 2, balde: 1 }),
    flag(108, { padrao: 5, vaso: 2, balde: 1 }),
    wave(124, { padrao: 3, saltador: 1, balao: 1 }),
    wave(136, { padrao: 4, vaso: 1, balde: 1, porta: 1 }),
    flag(154, { padrao: 6, zumbinho: 2, saltador: 1, vaso: 1, balde: 1, porta: 1, balao: 1 }),
  ]),
  dayGarden(9, 2.5, [
    wave(18, { padrao: 2 }),
    wave(30, { padrao: 2, vaso: 1 }),
    wave(42, { padrao: 2, saltador: 1, vaso: 1 }),
    wave(54, { padrao: 2, zumbinho: 2, balde: 1 }),
    flag(67, { padrao: 5, vaso: 3, balao: 1 }),
    wave(83, { padrao: 3, saltador: 1, porta: 1 }),
    wave(95, { padrao: 3, zumbinho: 2, vaso: 1 }),
    flag(108, { padrao: 6, vaso: 3 }),
    wave(124, { padrao: 3, vaso: 2, balao: 1 }),
    wave(136, { padrao: 3, saltador: 1, balde: 1 }),
    wave(148, { padrao: 4, zumbinho: 2, vaso: 1, porta: 2 }),
    flag(166, { padrao: 8, zumbinho: 2, saltador: 1, vaso: 2, balde: 2, porta: 2, balao: 1 }),
  ]),
  beltGarden(
    10,
    {
      every: 5,
      capacity: 7,
      cards: [
        ...['dispara-ervilha', 'dispara-ervilha', 'duplaervilha', 'duplaervilha', 'cacto', 'cacto'],
        ...['emaranhalga-lancadora', 'emaranhalga-lancadora', 'repolho-pulta', 'noz', 'noz'],
        ...['batata-mina', 'carnivora', 'cacto', 'cacto', 'cacto'],
      ],
    },
    [
      wave(16, { padrao: 2 }),
      wave(27, { padrao: 2, zumbinho: 2 }),
      wave(39, { padrao: 3, saltador: 1 }),
      flag(53, { padrao: 6, zumbinho: 2, vaso: 3 }),
      wave(70, { padrao: 4, vaso: 2, balao: 1 }),
      wave(82, { padrao: 4, saltador: 2, balde: 2 }),
      flag(96, { padrao: 7, vaso: 4, balde: 3 }),
      wave(112, { padrao: 4, zumbinho: 2, balde: 1, balao: 1 }),
      wave(124, { padrao: 4, saltador: 2, vaso: 1, porta: 2 }),
      flag(140, { padrao: 7, vaso: 4, balde: 3, gigante: 1 }),
      wave(158, { padrao: 4, vaso: 3, balao: 2 }),
      wave(170, { padrao: 5, saltador: 2, balde: 2, porta: 2 }),
      flag(188, {
        padrao: 9,
        zumbinho: 3,
        saltador: 2,
        vaso: 4,
        balde: 3,
        porta: 2,
        balao: 1,
        chefao: 1,
      }),
    ],
  ),
];

/** A fase que vem depois, se houver. */
export const levelAfter = (levelId: string): BattleLevel | undefined =>
  LEVELS[LEVELS.findIndex(({ id }) => id === levelId) + 1];

/** Quem estreia em cada fase, para a lápide dela. Sem estreia, quem aparece é o da bandeira. */
export function newcomerOf(level: BattleLevel): string {
  const before = LEVELS.slice(0, LEVELS.indexOf(level));
  const known = new Set(before.flatMap(({ waves }) => waves.flatMap(({ zombies }) => zombies)));
  const fresh = level.waves
    .flatMap(({ zombies }) => zombies)
    .filter((id) => !known.has(id) && id !== KINDS.bandeira);
  return fresh[0] ?? KINDS.bandeira;
}
