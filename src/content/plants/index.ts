import type { ActorFactory, PlantSpecies } from '@/engine/actors/species';
import { alfaceberg } from './alfaceberg';
import { batataMina } from './batata-mina';
import { cacto } from './cacto';
import { carnivora } from './carnivora';
import { disparaErvilha } from './dispara-ervilha';
import { disparaErvilhaSolar } from './dispara-ervilha-solar';
import { duplaervilha } from './duplaervilha';
import { emaranhalgaLancadora } from './emaranhalga-lancadora';
import { folhaInfernal } from './folha-infernal';
import { gelevilha } from './gelevilha';
import { girassol } from './girassol';
import { noz } from './noz';
import { pimentaFantasma } from './pimenta-fantasma';
import { repolhoPulta } from './repolho-pulta';

/** Todas as plantas do jogo. Planta nova: crie a pasta dela e acrescente aqui. */
export const PLANTS: readonly PlantSpecies[] = [
  emaranhalgaLancadora,
  disparaErvilhaSolar,
  carnivora,
  disparaErvilha,
  girassol,
  noz,
  repolhoPulta,
  batataMina,
  duplaervilha,
  cacto,
  alfaceberg,
  pimentaFantasma,
  folhaInfernal,
  gelevilha,
];

export const findSpecies = (id: string) => PLANTS.find((species) => species.id === id);

export function getSpecies(id: string): PlantSpecies {
  const species = findSpecies(id);
  if (!species) throw new Error(`Espécie desconhecida: "${id}".`);
  return species;
}

const loading = new Map<string, Promise<ActorFactory>>();

/** Baixa uma espécie uma vez só, não importa quantas dela existam no jardim. */
export function loadSpecies(id: string): Promise<ActorFactory> {
  let promise = loading.get(id);
  if (!promise) {
    promise = getSpecies(id).load();
    // se a internet falhar, a próxima tentativa começa do zero
    promise.catch(() => loading.delete(id));
    loading.set(id, promise);
  }
  return promise;
}
