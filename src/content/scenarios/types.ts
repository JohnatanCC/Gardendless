import type { Vector3 } from 'three';
import type { Cell, GardenMap } from '@/domain/types';
import type { Vec3 } from '@/engine/actors/species';
import type { SceneryBuilder } from '@/engine/scenery/types';

export interface CameraShot {
  position: Vec3;
  target: Vec3;
  /** Abertura vertical, em graus. Sem ela, a câmera escolhe pela largura da tela. */
  fov?: number;
}

/**
 * `scene`: o jardim inteiro. `board`: de cima, para arrumar. `pool`: a água de perto.
 * `battle`: o gramado todo, com espaço à direita para os zumbis entrarem.
 * `lineup`: os zumbis da fase na calçada, ao lado do painel de escolha.
 */
export type ScenarioShot = 'scene' | 'board' | 'pool' | 'battle' | 'lineup';

export interface ShotContext {
  /** Tela em pé (celular). */
  tall: boolean;
  /** Tamanho da tela, em pixels. */
  screen: { width: number; height: number };
  /** Posição da planta escolhida, da esquerda para a direita. */
  focusX: number;
  poolCenter: Vector3 | null;
}

/** Um jardim: onde se planta, o que tem em volta, a luz e as câmeras. Só dados, sem React. */
export interface ScenarioDefinition extends GardenMap {
  id: string;
  name: string;
  /** Cenários com a mesma semente têm as mesmas árvores e pedras. Sem ela, vale o `id`. */
  seed?: string;
  /** Plantas de um jardim novo. */
  starters: readonly { speciesId: string; cell: Cell }[];
  /** Peças do cenário, da mais distante para a mais próxima. */
  scenery: readonly SceneryBuilder[];
  light: {
    sun: { position: Vec3; color: string; intensity: number };
    ambient: { sky: string; ground: string; intensity: number };
  };
  /** Devolve `null` quando aquela câmera não existe no cenário. */
  shot(name: ScenarioShot, context: ShotContext): CameraShot | null;
}
