import { useEffect, useRef } from 'react';
import { CARD_SLOTS } from '@/content/levels';
import { getSpecies } from '@/content/plants';
import type { Battle } from '@/domain/battle/Battle';
import { useBattle } from '@/state/battleStore';
import { useGame } from '@/state/gameStore';
import { useWorld, useWorldEvent } from '@/state/worldContext';
import { PlantCard } from '../PlantCard';
import { SunIcon } from './SunIcon';

const noHover = () => {};

/** Sol guardado e as cinco vagas de plantas. As teclas 1 a 5 também escolhem. */
export function SeedBar({ battle }: { battle: Battle }) {
  const world = useWorld();
  const { cards } = battle.level;
  const sun = useBattle((state) => state.sun);
  const card = useBattle((state) => state.card);
  const portraits = useGame((state) => state.portraits);

  const choose = (speciesId: string) => {
    const { card: current, pickCard } = useBattle.getState();
    if (current === speciesId) pickCard(null);
    else if (battle.check(speciesId) === 'ok') pickCard(speciesId);
    else world.battle?.say('deny');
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
      <div className="sun-counter" role="status" aria-label={`${sun} de sol`}>
        <span className="sun-counter__icon">
          <SunIcon />
        </span>
        <span className="sun-counter__value">{sun}</span>
      </div>
      {Array.from({ length: CARD_SLOTS }, (_, i) => {
        const speciesId = cards[i];
        if (!speciesId) return <PlantCard key={i} name="Vaga livre" onHover={noHover} />;
        const { name, card: look, battle: stats } = getSpecies(speciesId);
        return (
          <PlantCard
            key={i}
            name={`${name}, ${stats.cost} de sol`}
            number={i + 1}
            colors={look.colors}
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
  useWorldEvent('frame', () => {
    const left = battle.rechargeLeft(speciesId) / seconds;
    if (shade.current) shade.current.style.transform = `scaleY(${left.toFixed(3)})`;
  });
  return <span className="plant-card__shade" ref={shade} />;
}
