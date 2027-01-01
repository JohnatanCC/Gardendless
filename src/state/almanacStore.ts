import { create } from 'zustand';
import { PLANTS } from '@/content/plants';
import { ZOMBIES } from '@/content/zombies';
import type { HitResult } from '@/domain/battle/training';
import type { PlantShow } from '@/engine/almanac/PlantShow';
import type { ZombieShow } from '@/engine/almanac/ZombieShow';

export type AlmanacPage = 'plants' | 'zombies';

/** Espaço da tela que a interface deixa livre para o personagem, em pixels. */
export interface FreeSpace {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface AlmanacState {
  /** A parte aberta, ou `null` com o almanaque fechado. */
  page: AlmanacPage | null;
  plantId: string;
  zombieId: string;
  /** O que o último tiro fez no zumbi, para o recado na tela. */
  training: HitResult | null;
  /** Os palcos vivos, para os botões falarem com quem está em cena. */
  plantShow: PlantShow | null;
  zombieShow: ZombieShow | null;
  space: FreeSpace | null;

  /** Troca a página na hora. Para passar pela cortina, use `openAlmanac`. */
  turnTo(page: AlmanacPage | null): void;
  choose(id: string): void;
  /** Vai para o próximo (1) ou o anterior (-1) da parte aberta. */
  step(by: 1 | -1): void;
  report(result: HitResult | null): void;
  setSpace(space: FreeSpace): void;
}

const neighbour = (list: readonly { id: string }[], id: string, by: number) => {
  const at = list.findIndex((item) => item.id === id);
  return list[(at + by + list.length) % list.length].id;
};

export const useAlmanac = create<AlmanacState>()((set, get) => ({
  page: null,
  plantId: PLANTS[0].id,
  zombieId: ZOMBIES[0].id,
  training: null,
  plantShow: null,
  zombieShow: null,
  space: null,

  turnTo: (page) => set({ page, training: null }),
  choose: (id) =>
    set(({ page }) => ({ [page === 'zombies' ? 'zombieId' : 'plantId']: id, training: null })),
  step(by) {
    const { page, plantId, zombieId, choose } = get();
    choose(page === 'zombies' ? neighbour(ZOMBIES, zombieId, by) : neighbour(PLANTS, plantId, by));
  },
  report: (training) => set({ training }),
  setSpace: (space) => set({ space }),
}));
