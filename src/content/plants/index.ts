import type { ActorFactory, PlantSpecies } from '@/engine/actors/species';
import { carnivora } from './carnivora';
import { disparaErvilhaSolar } from './dispara-ervilha-solar';
import { emaranhalgaLancadora } from './emaranhalga-lancadora';

/** Todas as plantas do jogo. Planta nova: crie a pasta dela e acrescente aqui. */
export const PLANTS: readonly PlantSpecies[] = [
  emaranhalgaLancadora,
  disparaErvilhaSolar,
  carnivora,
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
