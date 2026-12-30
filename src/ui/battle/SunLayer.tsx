import { useEffect, useRef, useState } from 'react';
import { smoothstep } from '@/core/math';
import { seedFrom } from '@/core/random';
import type { Battle } from '@/domain/battle/Battle';
import { SUN_LIFE } from '@/domain/battle/Battle';
import type { SunDrop } from '@/domain/battle/types';
import { cellCenter } from '@/domain/grid';
import { useBattle } from '@/state/battleStore';
import { useWorld, useWorldEvent } from '@/state/worldContext';
import { SunIcon } from './SunIcon';

const SKY_HEIGHT = 5.5;
const SKY_TIME = 3;
const HOP_TIME = 0.7;

interface Flight {
  id: string;
  left: number;
  top: number;
}

/** Sóis no gramado. Passar o mouse ou tocar já recolhe. */
export function SunLayer({ battle }: { battle: Battle }) {
  const world = useWorld();
  const drops = useBattle((state) => state.drops);
  const [flights, setFlights] = useState<Flight[]>([]);

  const collect = (drop: SunDrop, element: HTMLElement) => {
    if (battle.status !== 'playing') return;
    const { left, top } = element.getBoundingClientRect();
    setFlights((all) => [...all.filter(({ id }) => id !== drop.id), { id: drop.id, left, top }]);
    battle.collect(drop.id);
    world.battle?.say('sun');
  };

  return (
    <div className="sun-layer">
      {drops.map((drop) => (
        <Sun key={drop.id} drop={drop} battle={battle} onCollect={collect} />
      ))}
      {flights.map((flight) => (
        <FlyingSun
          key={flight.id}
          {...flight}
          onArrive={() => setFlights((all) => all.filter(({ id }) => id !== flight.id))}
        />
      ))}
    </div>
  );
}

interface SunProps {
  drop: SunDrop;
  battle: Battle;
  onCollect(drop: SunDrop, element: HTMLElement): void;
}

function Sun({ drop, battle, onCollect }: SunProps) {
  const world = useWorld();
  const button = useRef<HTMLButtonElement>(null);
  const age = useRef(0);
  const { x, z } = cellCenter(battle.map.grid, drop.cell);
  /** Cada sol cai um pouco para um lado, para dois não ficarem um em cima do outro. */
  const side = ((seedFrom(drop.id) % 100) / 100 - 0.5) * 0.9;

  useWorldEvent('frame', ({ dt }) => {
    const { current } = button;
    if (!current) return;
    age.current += dt;
    const k = Math.min(1, age.current / (drop.from === 'sky' ? SKY_TIME : HOP_TIME));
    const point =
      drop.from === 'sky'
        ? world.toScreen(x + side, 0.3 + SKY_HEIGHT * (1 - k), z)
        : world.toScreen(x + side * k, 0.7 - 0.45 * k + 1.1 * Math.sin(k * Math.PI), z + 0.45 * k);
    const leaving = smoothstep(age.current, SUN_LIFE - 1.5, SUN_LIFE);
    current.style.transform = `translate(${point.x}px, ${point.y}px) translate(-50%, -50%)`;
    current.style.opacity = String(1 - leaving);
    current.style.visibility = 'visible';
  });

  return (
    <button
      type="button"
      ref={button}
      className="sun"
      aria-label={`Recolher ${drop.amount} de sol`}
      onClick={(event) => onCollect(drop, event.currentTarget)}
      onPointerEnter={(event) =>
        event.pointerType === 'mouse' && age.current > 0.35 && onCollect(drop, event.currentTarget)
      }
    >
      <SunIcon />
    </button>
  );
}

function FlyingSun({ left, top, onArrive }: Flight & { onArrive(): void }) {
  const element = useRef<HTMLSpanElement>(null);
  const arrive = useRef(onArrive);
  useEffect(() => {
    const goal = document.querySelector('.sun-counter__icon')?.getBoundingClientRect();
    const from = `translate(${left}px, ${top}px)`;
    const to = goal ? `translate(${goal.left}px, ${goal.top}px) scale(0.7)` : from;
    const animation = element.current!.animate(
      [{ transform: from }, { transform: to, opacity: 0.6 }],
      { duration: 480, easing: 'cubic-bezier(0.5, 0, 0.7, 1)', fill: 'forwards' },
    );
    animation.onfinish = () => arrive.current();
    return () => animation.cancel();
  }, [left, top]);
  return (
    <span ref={element} className="sun sun--flying" aria-hidden="true">
      <SunIcon />
    </span>
  );
}
