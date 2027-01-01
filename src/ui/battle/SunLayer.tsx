import { useRef } from 'react';
import { stage } from '@/core/stage';
import type { Battle } from '@/domain/battle/Battle';
import type { SunDrop } from '@/domain/battle/types';
import { useBattle } from '@/state/battleStore';
import { useWorld, useWorldEvent } from '@/state/worldContext';

/** O sol que acabou de nascer não é recolhido por um mouse que já estava ali. */
const SETTLE_TIME = 0.35;

/** Onde tocar para recolher os sóis do gramado. Quem desenha os sóis é a cena 3D. */
export function SunLayer({ battle }: { battle: Battle }) {
  const world = useWorld();
  const drops = useBattle((state) => state.drops);

  const collect = (drop: SunDrop) => {
    if (battle.status !== 'playing') return;
    const counter = document.querySelector('.sun-counter__icon')?.getBoundingClientRect();
    if (counter) {
      const { left, width, height } = stage();
      const goal = {
        x: ((counter.left - left + counter.width / 2) / width) * 2 - 1,
        y: 1 - ((counter.top + counter.height / 2) / height) * 2,
      };
      world.battle?.suns.collect(drop.id, goal, world.camera);
    }
    battle.collect(drop.id);
    world.battle?.say('sun');
  };

  return (
    <div className="sun-layer">
      {drops.map((drop) => (
        <SunTarget key={drop.id} drop={drop} onCollect={collect} />
      ))}
    </div>
  );
}

interface SunTargetProps {
  drop: SunDrop;
  onCollect(drop: SunDrop): void;
}

/** Passar o mouse ou tocar já recolhe. */
function SunTarget({ drop, onCollect }: SunTargetProps) {
  const world = useWorld();
  const button = useRef<HTMLButtonElement>(null);
  const age = useRef(0);

  useWorldEvent('frame', ({ dt }) => {
    const spot = world.battle?.suns.spot(drop.id);
    const { current } = button;
    if (!current || !spot) return;
    age.current += dt;
    const { x, y } = world.toScreen(spot.x, spot.y, spot.z);
    current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    current.style.visibility = 'visible';
  });

  return (
    <button
      type="button"
      ref={button}
      className="sun"
      aria-label={`Recolher ${drop.amount} de sol`}
      onClick={() => onCollect(drop)}
      onPointerEnter={(event) =>
        event.pointerType === 'mouse' && age.current > SETTLE_TIME && onCollect(drop)
      }
    />
  );
}
