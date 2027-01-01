import { useEffect, useRef } from 'react';
import { FAMILIES } from '@/content/families';
import { getSpecies } from '@/content/plants';
import type { Battle } from '@/domain/battle/Battle';
import { SUN_FLIGHT } from '@/engine/battle/SunField';
import { useBattle } from '@/state/battleStore';
import { useGame } from '@/state/gameStore';
import { useWorld, useWorldEvent } from '@/state/worldContext';
import { PlantCard } from '../PlantCard';
import { ShovelButton } from './ShovelButton';
import { SunIcon } from './SunIcon';

const noHover = () => {};

/** Falta sol: o contador faz que não. */
const SHORT_OF_SUN: Keyframe[] = [
  { transform: 'translateX(0)', filter: 'none' },
  { transform: 'translateX(-7px)', filter: 'hue-rotate(-45deg) saturate(2.4)' },
  { transform: 'translateX(7px)' },
  { transform: 'translateX(-5px)', filter: 'hue-rotate(-45deg) saturate(2.4)' },
  { transform: 'translateX(0)', filter: 'none' },
];
const GOT_SUN: Keyframe[] = [{ scale: 1 }, { scale: 1.13 }, { scale: 1 }];
/** A carta voltou: pula e brilha. */
const READY: Keyframe[] = [
  { transform: 'none', filter: 'brightness(1)' },
  { transform: 'translateY(-7px) scale(1.06)', filter: 'brightness(1.45)' },
  { transform: 'none', filter: 'brightness(1)' },
];

function play(element: Element | null | undefined, keyframes: Keyframe[], duration: number) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  element?.animate(keyframes, { duration, easing: 'ease-out' });
}

/** Sol guardado e as plantas da fase. As teclas 1, 2, 3... também escolhem. */
export function SeedBar({ battle }: { battle: Battle }) {
  const world = useWorld();
  const { cards } = battle;
  const sun = useBattle((state) => state.sun);
  const card = useBattle((state) => state.card);
  const portraits = useGame((state) => state.portraits);

  const counter = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      battle.events.on('sunCollected', () =>
        world.scheduler.after(SUN_FLIGHT, () => play(counter.current, GOT_SUN, 260)),
      ),
    [battle, world],
  );

  const choose = (speciesId: string) => {
    const { card: current, pickCard } = useBattle.getState();
    if (current === speciesId) pickCard(null);
    else if (battle.check(speciesId) === 'ok') {
      pickCard(speciesId);
      world.battle?.say('lift');
    } else {
      world.battle?.say('deny');
      if (battle.check(speciesId) === 'expensive') play(counter.current, SHORT_OF_SUN, 380);
    }
  };
  const latest = useRef(choose);
  useEffect(() => {
    latest.current = choose;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const speciesId = cards[Number(event.key) - 1];
      if (speciesId && !event.ctrlKey && !event.metaKey && !event.altKey) latest.current(speciesId);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [cards]);

  return (
    <div className="seed-bar" role="group" aria-label="Plantas da fase">
      <div className="sun-counter" ref={counter} role="status" aria-label={`${sun} de sol`}>
        <span className="sun-counter__icon">
          <SunIcon />
        </span>
        <span className="sun-counter__value">{sun}</span>
      </div>
      <div className="seed-bar__cards">
        {cards.map((speciesId, i) => {
          const { name, family, battle: stats } = getSpecies(speciesId);
          return (
            <PlantCard
              key={speciesId}
              name={`${name}, ${stats.cost} de sol`}
              number={i + 1}
              colors={FAMILIES[family].colors}
              portrait={portraits[speciesId]}
              selected={card === speciesId}
              dimmed={sun < stats.cost}
              onSelect={() => choose(speciesId)}
              onHover={noHover}
            >
              <RechargeShade battle={battle} speciesId={speciesId} seconds={stats.recharge} />
              <span className="plant-card__cost">{stats.cost}</span>
            </PlantCard>
          );
        })}
      </div>
      <ShovelButton />
    </div>
  );
}

interface ShadeProps {
  battle: Battle;
  speciesId: string;
  seconds: number;
}

/** Sombra que desce da carta enquanto ela recarrega. */
function RechargeShade({ battle, speciesId, seconds }: ShadeProps) {
  const shade = useRef<HTMLSpanElement>(null);
  const wasWaiting = useRef(false);
  useWorldEvent('frame', () => {
    const left = battle.rechargeLeft(speciesId) / seconds;
    if (wasWaiting.current && !left) play(shade.current?.parentElement, READY, 420);
    wasWaiting.current = left > 0;
    if (shade.current) shade.current.style.transform = `scaleY(${left.toFixed(3)})`;
  });
  return <span className="plant-card__shade" ref={shade} />;
}
