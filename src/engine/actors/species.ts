import type { BattlePlantRules } from '@/domain/battle/types';
import type { SoundBank } from '../audio/AudioEngine';
import type { GardenWorld } from '../world/GardenWorld';
import type { PlantActor } from './PlantActor';

export type Vec3 = readonly [x: number, y: number, z: number];

/** Câmera e pose do retrato que aparece na moldura. */
export interface PortraitPose {
  /** Para onde ela vira, em radianos. */
  yaw: number;
  camera: Vec3;
  lookAt: Vec3;
  /** Momento da animação parada, em segundos. */
  time: number;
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
  /** Texto do botão de ataque. */
  attackLabel: string;
  /** O que ela diz quando tentam plantar em um terreno que não serve. */
  refusal?: string;
  card: { colors: readonly [top: string, bottom: string]; portrait: PortraitPose };
  closeUp(view: { inWater: boolean; tall: boolean }): Framing;
  sounds: SoundBank;
  /** Baixa modelo e pinturas, uma vez por espécie, e devolve quem cria cada planta. */
  load(): Promise<ActorFactory>;
}
