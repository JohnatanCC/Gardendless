import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { ResolutionGovernor } from '@/core/ResolutionGovernor';
import { usePlants } from '@/state/gameStore';
import { useWorld } from '@/state/worldContext';

/** Segundos de folga depois que a última planta brota. Antes disso o peso da cena ainda muda. */
const WARM_UP = 3;

/** Diminui a nitidez da cena quando a máquina não acompanha. O HUD continua nítido. */
export function AdaptiveResolution({ onChange }: { onChange(scale: number): void }) {
  const world = useWorld();
  const [governor] = useState(() => new ResolutionGovernor());
  const plants = usePlants();
  const calm = useRef(0);
  // a troca de lugar pesa por um instante, e isso não diz nada sobre a máquina
  useEffect(() => void (calm.current = 0), [world]);
  useFrame((_, dt) => {
    if (world.readyActors.length < plants.length) {
      calm.current = 0;
      return;
    }
    calm.current += Math.min(dt, 0.1);
    if (calm.current > WARM_UP && governor.frame(dt)) onChange(governor.scale);
  });
  return null;
}
