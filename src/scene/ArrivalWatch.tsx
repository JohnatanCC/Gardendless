import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { useBattle } from '@/state/battleStore';
import { useBoot } from '@/state/bootStore';
import { usePlants } from '@/state/gameStore';
import { useTravel } from '@/state/travel';
import { useWorld } from '@/state/worldContext';

/** Quadros seguidos sem travar para o lugar contar como pronto. */
const SMOOTH_FRAMES = 4;
const SMOOTH = 0.05;
/** Uma máquina lenta nunca fica lisa: depois destes segundos, a cortina abre assim mesmo. */
const LONGEST_WAIT = 2.5;
/** Segundos com a barra cheia na abertura, para o gigante ser visto. */
const ENCORE = 1.5;

/** Abre a cortina quando o lugar novo carregou e já está andando liso. */
export function ArrivalWatch() {
  const world = useWorld();
  const plants = usePlants();
  const phase = useTravel((state) => state.phase);
  const stage = useBoot((state) => state.stage);
  const failed = useBattle((state) => state.loadFailed);
  const wait = useRef({ smooth: 0, seconds: 0 });
  const isFirst = useRef(true);
  useEffect(() => void (wait.current = { smooth: 0, seconds: 0 }), [world, phase, stage]);
  useFrame((_, dt) => {
    if (phase !== 'covered' || stage !== 'ready') return;
    const isLoaded = world.actorCount >= plants.length && (world.battle?.isReady ?? true);
    if (!isLoaded && !failed) return;
    const now = wait.current;
    now.seconds += dt;
    now.smooth = dt < SMOOTH ? now.smooth + 1 : 0;
    if (isFirst.current && now.seconds < ENCORE) return;
    if (now.smooth < SMOOTH_FRAMES && now.seconds < LONGEST_WAIT) return;
    isFirst.current = false;
    useTravel.getState().arrive();
  });
  return null;
}
