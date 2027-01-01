import type { Object3D, Vector3 } from 'three';
import type { Random } from '@/core/random';
import type { Grid } from '@/domain/types';
import type { Frame, Uniform } from '../frame';
import type { Pool } from '../pool/Pool';
import type { GardenWorld } from '../world/GardenWorld';
import type { PlantedMask } from '../world/PlantedMask';

/** O que uma peça de cenário recebe para se montar. */
export interface SceneryContext {
  time: Uniform<number>;
  /** Quanto a névoa recuou, de 0 a 1. */
  clearing: Uniform<number>;
  random: Random;
  grid: Grid;
  pool: Pool;
  planted: PlantedMask;
  /** Celular ou tela pequena: menos detalhe. */
  lowDetail: boolean;
}

export interface SceneryPiece {
  object: Object3D;
  update?(frame: Frame): void;
  /** Alguém clicou nela, no almanaque ou no menu. */
  tap?(at: Vector3, world: GardenWorld): void;
}

/** Uma peça de cenário: céu, cerca, árvores... Quem decide quais usar é o cenário. */
export type SceneryBuilder = (context: SceneryContext) => SceneryPiece;
