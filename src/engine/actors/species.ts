import type { BattlePlantRules } from '@/domain/battle/types';
import type { PlantFamily } from '@/domain/types';
import type { SoundBank } from '../audio/AudioEngine';
import type { GardenWorld } from '../world/GardenWorld';
import type { PlantActor } from './PlantActor';

export type Vec3 = readonly [x: number, y: number, z: number];

/**
 * O retrato que aparece na moldura. O ângulo é o mesmo em que ela fica plantada e a câmera é igual para
 * todas; cada uma só diz onde está o rosto e quanto dele cabe na moldura.
 */
export interface PortraitPose {
  /** Centro do rosto, no modelo parado. */
  face: Vec3;
  /** Altura do que aparece, em unidades do mundo. */
  size: number;
  /** Momento da animação parada, em segundos. */
  time: number;
  /** Para onde ela se vira na foto do rosto, em radianos. Sem isso, fica virada como no jardim. */
  yaw?: number;
  /** Ossos dobrados à mão, em radianos. */
  bend?: Readonly<Record<string, Vec3>>;
  /** Osso solto que deve acompanhar outro (a alga dentro da concha). */
  follow?: { bone: string; to: string };
}

/** Posição de câmera em relação à planta. */
export interface Framing {
  position: Vec3;
  target: Vec3;
}

export type ActorFactory = (world: GardenWorld, id: string) => PlantActor;

/** Tudo o que define uma espécie. Cada planta do jogo exporta um destes. */
export interface PlantSpecies extends BattlePlantRules {
  /** O que ela faz, em uma ou duas frases, para quem está escolhendo. */
  about: string;
  /** Texto do botão de ataque. */
  attackLabel: string;
  /** O que ela diz quando tentam plantar em um terreno que não serve. */
  refusal?: string;
  family: PlantFamily;
  card: { portrait: PortraitPose };
  closeUp(view: { inWater: boolean; tall: boolean }): Framing;
  sounds: SoundBank;
  /** Baixa modelo e pinturas, uma vez por espécie, e devolve quem cria cada planta. */
  load(): Promise<ActorFactory>;
}
