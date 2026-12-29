import { createContext, useContext, useEffect, useRef } from 'react';
import type { GardenWorld, WorldEvents } from '@/engine/world/GardenWorld';

export const WorldContext = createContext<GardenWorld | null>(null);

export function useWorld() {
  const world = useContext(WorldContext);
  if (!world) throw new Error('useWorld só funciona dentro de <WorldProvider>.');
  return world;
}

/** Escuta um aviso do motor enquanto o componente existir. */
export function useWorldEvent<K extends keyof WorldEvents>(
  event: K,
  listener: ((payload: WorldEvents[K]) => void) | undefined,
) {
  const world = useWorld();
  const latest = useRef(listener);
  useEffect(() => {
    latest.current = listener;
  });
  useEffect(() => world.events.on(event, (payload) => latest.current?.(payload)), [world, event]);
}
