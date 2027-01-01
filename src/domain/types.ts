/** Um quadrado do jardim, contando a partir de zero. */
export interface Cell {
  col: number;
  row: number;
}

export interface Grid {
  cols: number;
  rows: number;
  /** Lado de cada quadrado, em unidades do mundo 3D. */
  tile: number;
}

export type Terrain = 'land' | 'water';

/** A que grupo ela pertence, pelo jeito de lutar. Define a cor do fundo do retrato (`content/families.ts`). */
export type PlantFamily =
  'pea' | 'fire' | 'explosive' | 'ice' | 'strength' | 'sun' | 'defense' | 'launcher' | 'piercing';

/**
 * O que ela é, para as interações, que são escritas para traços, e não para plantas:
 * toda "pea" é curiosa com toda "catapult", inclusive as que ainda vão chegar.
 */
export type PlantTrait = 'pea' | 'catapult';

/** O que toda planta sabe fazer. */
export type CommonAction = 'idle' | 'attack' | 'happy' | 'hurt' | 'plant';
/** Etapas que só algumas plantas têm. */
export type SpecialAction = 'chew' | 'swallow';
export type PlantAction = CommonAction | SpecialAction;

/** O que as regras do jogo precisam saber de uma espécie. Nada de 3D aqui. */
export interface PlantRules {
  id: string;
  name: string;
  traits: readonly PlantTrait[];
  habitat: {
    /** Onde ela fica feliz e com a cor viva. */
    favorite: Terrain;
    /** Onde ela aceita ser plantada. */
    lives: readonly Terrain[];
  };
}

/** Uma planta no jardim. É isto que vai para o save. */
export interface PlacedPlant {
  id: string;
  speciesId: string;
  cell: Cell;
  /** Último quadrado de terra onde ela esteve, para saber para onde voltar ao sair da água. */
  landCell: Cell;
}

/** A parte de um cenário que as regras enxergam. */
export interface GardenMap {
  grid: Grid;
  water: readonly Cell[];
}
