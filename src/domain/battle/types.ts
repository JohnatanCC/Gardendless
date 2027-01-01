import type { Cell, PlacedPlant, PlantRules } from '../types';

/*
 * Medidas da batalha: distância em quadrados e tempo em segundos. O centro da primeira coluna é
 * x = 0, o da segunda é x = 1. Os zumbis entram pela direita e andam para x menor.
 */

export type PlantAttack =
  /**
   * Tiro reto: acerta o primeiro zumbi da fileira. `windup` é o tempo até o tiro sair. Com `volley`, cada
   * ataque solta vários tiros, um a cada `gap` segundos. Com `pierce`, o tiro atravessa e acerta até
   * `targets` zumbis, perdendo `loss` de dano a cada um. Com `sky`, ela mira no alto enquanto houver alguém
   * voando na fileira: esse tiro só acerta quem voa. Com `tall`, o tiro é alto o bastante para acertar quem anda
   * e quem voa. Com `trail`, a fileira pega fogo por onde ele passa: cada
   * ponto queima por `time` segundos e tira `damage` por segundo de quem está no chão.
   */
  | {
      kind: 'shot';
      damage: number;
      every: number;
      windup: number;
      speed: number;
      volley?: { shots: number; gap: number };
      pierce?: { targets: number; loss: number };
      sky?: true;
      tall?: true;
      trail?: Trail;
      /** Quem leva o tiro fica gelado. */
      chill?: Chill;
      /** Depois de `after` ataques, o tiro do seguinte sai carregado e congela por `hold` segundos, e depois gela. */
      charge?: { after: number; hold: number; chill: Chill };
    }
  /** Arremesso em arco: cai em cima do primeiro zumbi da fileira, a pé ou voando. */
  | { kind: 'lob'; damage: number; every: number; windup: number }
  /**
   * Engole um zumbi inteiro e fica `digest` segundos mastigando, sem defesa. Quem é grande demais para
   * caber na boca leva só uma mordida, de `bite` de dano.
   */
  | {
      kind: 'swallow';
      reach: number;
      windup: number;
      digest: number;
      rest: number;
      bite: number;
    }
  /**
   * Fica `arming` segundos enterrada, sem defesa. Depois, o primeiro zumbi que chega a `reach` faz a mina
   * explodir: acerta todos os do quadrado e some junto.
   */
  | { kind: 'mine'; arming: number; windup: number; reach: number; damage: number }
  /**
   * O primeiro zumbi que chega a `reach` a faz estourar e sumir. Não fere: todos os do quadrado ficam
   * `hold` segundos congelados e, quando o gelo quebra, gelados.
   */
  | { kind: 'freeze'; windup: number; reach: number; hold: number; chill: Chill }
  /**
   * Suga `damage` de vida, a cada `every` segundos, de todos os que estão a até `reach` à frente na fileira, e
   * explode quando junta `capacity`. O tempo corre desde o primeiro que ela alcança: depois de `patience` segundos
   * começa a contagem, de `fuse`, e no fim ela explode do mesmo jeito, com a força do que juntou.
   */
  | {
      kind: 'drain';
      reach: number;
      damage: number;
      every: number;
      capacity: number;
      patience: number;
      fuse: number;
      windup: number;
      /** Cheia, causa `damage` a até `reach` quadrados, na fileira dela e nas vizinhas. */
      blast: { damage: number; reach: number };
    };

export interface Trail {
  damage: number;
  time: number;
}

/** Por `time` segundos, tudo o que o zumbi faz corre em `pace` do ritmo normal: 0,5 é a metade. */
export interface Chill {
  pace: number;
  time: number;
}

/**
 * Entra na terra quando um zumbi chega a `reach`. Lá embaixo ninguém a morde, ela para de atacar de longe
 * e fere todos os que estão em cima, a cada `every` segundos. Sai depois de `calm` segundos sem ninguém.
 */
export interface Burrow {
  reach: number;
  damage: number;
  every: number;
  calm: number;
}

export interface PlantStats {
  /** Preço em sol. */
  cost: number;
  /** Segundos até poder plantar outra igual. */
  recharge: number;
  health: number;
  attack?: PlantAttack;
  burrow?: Burrow;
  /** Sol que ela produz. Quem se prepara antes de soltar avisa `windup` segundos antes. */
  sun?: { amount: number; every: number; windup?: number };
}

export type BattlePlantRules = PlantRules & { battle: PlantStats };

export type HatKind = 'pot' | 'bucket';

/** Chega correndo com uma vara, a `speed`. A `reach` da primeira planta, salta por cima dela em `time`. */
export interface Vault {
  speed: number;
  reach: number;
  time: number;
}

/**
 * Fortalece os outros zumbis a até `reach` quadrados, na fileira dele e nas vizinhas: 1,5 dá um 3x3. Velocidade
 * e mordida são multiplicadas só enquanto estão perto; a vida extra vem uma vez e fica.
 */
export interface Rally {
  reach: number;
  speed: number;
  damage: number;
  health: number;
}

/**
 * Leva outro zumbi nas costas. Quando a vida cai à fração `below`, para, leva `windup` segundos para pegá-lo e o
 * lança `ahead` quadrados à frente, sem passar da primeira coluna. O voo dura `flight` segundos.
 */
export interface Rider {
  /** Id do zumbi que ele leva. */
  zombie: string;
  below: number;
  ahead: number;
  windup: number;
  flight: number;
}

interface ZombieBasics {
  id: string;
  name: string;
  health: number;
  /** Quadrados por segundo. */
  speed: number;
  /** O que ele usa na cabeça. Quebra quando a vida chega a `breaksAt`. */
  hat?: { kind: HatKind; breaksAt: number };
  /**
   * Entra voando, a `speed` quadrados por segundo, por cima de plantas e cortadores. Os golpes que o alcançam
   * gastam a vida do balão, `health`, sem ferir o zumbi. Quando ela acaba, ele cai e segue a pé.
   */
  balloon?: { speed: number; health: number };
  /** Salta uma planta, larga a vara e segue a pé. No ar, só uma explosão o alcança. */
  vault?: Vault;
  /** Leva outro nas costas e o lança quando está ferido. */
  rider?: Rider;
  /** Carrega uma bandeira que fortalece quem está em volta. */
  rally?: Rally;
  /**
   * Anda atrás de uma porta. Das plantas, só o ferem os tiros que perfuram, os arremessos, que caem por cima, e
   * quem espeta de baixo da terra ou suga a vida. Os outros tiros param nela, e bocas e minas o ignoram.
   */
  shield?: true;
  /** Não cabe na boca de nenhuma planta. */
  tooBig?: true;
}

/**
 * O golpe de quem carrega algo pesado: para a `reach` da planta, leva `windup` segundos para bater, acaba
 * com ela de uma vez e descansa `rest` segundos.
 */
export interface Smash {
  reach: number;
  windup: number;
  rest: number;
}

/**
 * O chefão que rasteja por duas fileiras de uma vez e esmaga tudo por onde passa. O `x` dele é a frente do corpo, que
 * se estende por `length` quadrados para trás.
 */
export interface Boss {
  length: number;
  /** Segundos entre um ataque e outro. */
  every: number;
  /** Cospe uma onda de gosma que corre `reach` quadrados pelas duas fileiras. */
  spit: { reach: number; damage: number; windup: number; speed: number; rest: number };
  /**
   * Esconde-se na concha, gira e dispara até a planta mais perto, a no máximo `reach`. Esmaga a primeira de cada
   * fileira e volta ao lugar em um salto.
   */
  spin: { reach: number; hide: number; windup: number; speed: number; hop: number; rest: number };
  /** Muda de fileiras a cada `every` segundos, a `speed` fileiras por segundo. */
  slide: { every: number; speed: number };
  /** O rastro: fere `damage` por segundo e seca em `time`. */
  slime: Trail;
  /** Com a vida abaixo desta fração, os ataques correm `pace` vezes mais rápido. */
  fury: { below: number; pace: number };
  /** Frações da vida em que a concha racha, da maior para a menor. */
  cracks: readonly number[];
  /** Quanto os golpes que perfuram valem nele. */
  pierced: number;
  /** O que cada cortador de grama tira da vida dele. */
  mowed: number;
}

/** Um zumbi come a planta aos poucos, a esmaga de um golpe ou, se é o chefão, passa por cima. */
export type ZombieStats = ZombieBasics &
  (
    | { bite: { damage: number; every: number }; smash?: undefined; boss?: undefined }
    | { smash: Smash; bite?: undefined; boss?: undefined }
    | { boss: Boss; bite?: undefined; smash?: undefined }
  );

/** As etapas dos ataques do chefão, na ordem: as duas do cuspe e as cinco do giro. */
export type BossPhase = 'spit' | 'spat' | 'hide' | 'rev' | 'dash' | 'hop' | 'emerge';

/** O que o chefão está fazendo: a etapa, quanto dela já passou e, no giro, de onde saiu e até onde vai. */
export interface BossAct {
  phase: BossPhase;
  clock: number;
  time: number;
  from: number;
  to: number;
}

/** Um quadrado com gosma no chão e os segundos até ela secar. */
export interface Slime extends Cell {
  left: number;
}

export interface Wave {
  /** Segundos desde o começo da fase. */
  at: number;
  /** Ids dos zumbis que entram, cada um em uma fileira sorteada. */
  zombies: readonly string[];
  /** Onda grande, com aviso na tela. */
  huge?: boolean;
}

/** Entrega uma das `cards`, sorteada, a cada `every` segundos, enquanto couber. */
export interface Conveyor {
  every: number;
  capacity: number;
  /** Repetir uma planta aqui faz ela vir mais vezes. */
  cards: readonly string[];
}

/** Uma planta esperando na esteira. */
export interface BeltCard {
  readonly id: string;
  readonly speciesId: string;
}

export interface BattleLevel {
  id: string;
  name: string;
  scenarioId: string;
  /** Plantas à disposição. */
  cards: readonly string[];
  /** Quantas delas a pessoa leva. Com isto, a fase só começa depois da escolha. */
  slots?: number;
  /** Fase de esteira: as plantas chegam sozinhas e de graça, e não cai sol do céu. */
  conveyor?: Conveyor;
  startingSun: number;
  /** Sol que cai do céu. */
  skySun: { amount: number; every: number };
  waves: readonly Wave[];
}

export interface PlantInBattle extends PlacedPlant {
  health: number;
  readonly rules: BattlePlantRules;
  /** Segundos desde que foi plantada. */
  age: number;
  sunIn: number;
  attackIn: number;
  /** Golpe em preparo: segundos até sair. */
  windup: number | null;
  /** Segundos que faltam para terminar de mastigar. */
  digesting: number;
  /** Mira em quem voa. */
  aimsHigh: boolean;
  /** Está embaixo da terra. */
  burrowed: boolean;
  /** Enterrada: segundos até o próximo golpe e até sair. */
  stabIn: number;
  calmFor: number;
  /** Vida que já sugou e segundos desde a primeira vez. */
  absorbed: number;
  hauntedFor: number | null;
  /** Ataques desde o último tiro carregado. */
  volleys: number;
}

export interface ZombieInBattle {
  readonly id: string;
  readonly stats: ZombieStats;
  /** Quem ocupa duas fileiras fica entre elas: 1,5 é entre a 1 e a 2. */
  row: number;
  x: number;
  health: number;
  /** Pendurado no balão, fora do alcance de quase tudo. */
  flying: boolean;
  /** Quanto o balão ainda aguenta. */
  balloon: number;
  /** A força que recebe da bandeira perto dele, se houver. */
  boost: Rally | null;
  /** Já ganhou a vida extra. */
  toughened: boolean;
  /** Ainda corre com a vara na mão. */
  hasPole: boolean;
  /** No ar, saltando ou lançado: de onde, até onde, em quantos segundos e quantos já passaram. */
  jump: { from: number; to: number; time: number; clock: number } | null;
  /** Ainda leva outro nas costas. */
  hasRider: boolean;
  /** Segundos até lançar quem leva nas costas, depois que começa a pegá-lo. */
  throwIn: number | null;
  /** Id da planta que ele está comendo ou vai esmagar. */
  eating: string | null;
  biteIn: number;
  /** Golpe em preparo: segundos até bater. */
  smashIn: number | null;
  /** Segundos que faltam para se mexer de novo, depois do golpe ou da queda. */
  resting: number;
  /** Segundos que faltam para o gelo quebrar. */
  frozen: number;
  /** Segundos que faltam para voltar ao ritmo normal. Só contam depois que o gelo quebra. */
  chilled: number;
  /** O frio que o deixa lento. */
  chill: Chill | null;
  /** O ataque do chefão em andamento, as rachaduras da concha e a fileira para onde ele desliza. */
  act: BossAct | null;
  cracks: number;
  slidingTo: number | null;
}

/** O cortador de grama de uma fileira: a última defesa, que só funciona uma vez. */
export interface Mower {
  readonly row: number;
  x: number;
  running: boolean;
  /** Já bateu no chefão. */
  struck?: boolean;
}

export interface SunDrop {
  readonly id: string;
  readonly amount: number;
  readonly cell: Cell;
  readonly from: 'sky' | 'plant';
}

/** O que derrubou o zumbi: um golpe qualquer, uma explosão, o cortador, a falta de vida ou o fogo no chão. */
export type DeathCause = 'hit' | 'blast' | 'mower' | 'drain' | 'burn';

export interface BattleEvents {
  planted: PlantInBattle;
  /** `charged`: o tiro deste ataque sai carregado. */
  attack: { plantId: string; charged?: boolean };
  /** A planta começou a se preparar para soltar um sol. */
  sunComing: { plantId: string };
  caught: { plantId: string; zombieId: string };
  missed: { plantId: string };
  digested: { plantId: string };
  /** A mina saiu da terra e já pode explodir. */
  armed: { plantId: string };
  /** Ela se gastou de uma vez: a mina explodiu ou o gelo estourou. */
  exploded: { plantId: string };
  /** Sugou a vida destes zumbis. `full` vai de 0 a 1, quando ela enche e explode. */
  drained: { plantId: string; zombieIds: readonly string[]; full: number };
  /** Não encheu a tempo: começou a contagem para explodir assim mesmo. */
  fading: { plantId: string };
  burrowed: { plantId: string };
  surfaced: { plantId: string };
  /** Enterrada, feriu quem estava em cima. */
  stabbed: { plantId: string };
  spawned: ZombieInBattle;
  /** Um tiro reto acertou. `stops` é falso quando ele atravessa e segue em frente. */
  shotLanded: { plantId: string; zombieId: string; stops: boolean };
  /** O tiro parou na porta, sem ferir. */
  blocked: { zombieId: string };
  /** A planta passou a mirar em quem voa, ou voltou a mirar no chão. */
  aimed: { plantId: string; high: boolean };
  /** O balão levou um golpe e aguentou. */
  balloonHurt: { zombieId: string };
  /** O balão estourou, e ele está caindo. */
  popped: { zombieId: string };
  /** Fincou a vara e saiu do chão. */
  vaulting: { zombieId: string };
  /** Parou para pegar quem leva nas costas. */
  throwing: { zombieId: string };
  /** Lançou: `riderId` é o zumbi novo, que acabou de sair pelo ar. */
  thrown: { zombieId: string; riderId: string };
  zombieHurt: { zombieId: string; cause: DeathCause };
  zombieDied: { zombieId: string; cause: DeathCause };
  mowerStarted: Mower;
  /** `left` é quanto sobrou da vida da planta, de 1 a 0. */
  bitten: { plantId: string; zombieId: string; left: number };
  /** O zumbi começou a erguer o que carrega. */
  smashing: { zombieId: string };
  /** O golpe caiu. Sem `plantId`, só acertou o chão. */
  smashed: { zombieId: string; plantId: string | null };
  /** O chefão passou por cima da planta. Logo depois vem `plantEaten`. */
  crushed: { plantId: string; zombieId: string };
  /** A gosma feriu a planta: a onda do cuspe ou a do chão. */
  slimed: { plantId: string; left: number };
  /** O chefão começou uma etapa do ataque. */
  bossActs: { zombieId: string; phase: BossPhase };
  /** A concha rachou mais um pouco: 1 na primeira vez. */
  cracked: { zombieId: string; stage: number };
  /** Ele ficou com pouca vida e acelerou. */
  enraged: { zombieId: string };
  plantEaten: { plantId: string };
  /** A pá arrancou uma planta. */
  dugUp: { plantId: string; cell: Cell };
  sunCollected: SunDrop;
  /** `last`: depois desta não vem mais nenhuma enorme. */
  hugeWave: { last: boolean };
  finished: { won: boolean };
  /** Mudou algo que a tela mostra: sol, plantas, gotas de sol ou o andamento. */
  changed: null;
}

/** `choosing`: esperando a pessoa escolher as plantas. */
export type BattleStatus = 'choosing' | 'playing' | 'won' | 'lost';
export type PlantingResult =
  'ok' | 'unavailable' | 'expensive' | 'recharging' | 'outside' | 'occupied' | 'wrong-terrain';
