import { useEffect } from 'react';
import { FAMILIES } from '@/content/families';
import { getSpecies } from '@/content/plants';
import type { Battle } from '@/domain/battle/Battle';
import { useBattle } from '@/state/battleStore';
import { useGame } from '@/state/gameStore';
import { PlantCard } from '../PlantCard';
import { ShovelButton } from './ShovelButton';

const noHover = () => {};

/** A esteira: as plantas chegam sozinhas, de graça. As teclas 1, 2, 3... também escolhem. */
export function BeltBar({ battle }: { battle: Battle }) {
  const belt = useBattle((state) => state.belt);
  const card = useBattle((state) => state.card);
  const portraits = useGame((state) => state.portraits);
  const capacity = battle.level.conveyor?.capacity ?? 0;
  // cartas iguais valem o mesmo: quem sai é sempre a mais antiga
  const marked = belt.find(({ speciesId }) => speciesId === card)?.id;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const chosen = belt[Number(event.key) - 1];
      if (chosen && !event.ctrlKey && !event.metaKey && !event.altKey) pick(chosen.speciesId);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [belt]);

  return (
    <div className="seed-bar belt" role="group" aria-label="Esteira de plantas">
      <div className="belt__cards" style={{ '--capacity': capacity } as React.CSSProperties}>
        {belt.map(({ id, speciesId }, i) => {
          const { name, family } = getSpecies(speciesId);
          return (
            <div className="belt__card" key={id}>
              <PlantCard
                name={name}
                number={i + 1}
                colors={FAMILIES[family].colors}
                portrait={portraits[speciesId]}
                selected={id === marked}
                onSelect={() => pick(speciesId)}
                onHover={noHover}
              />
            </div>
          );
        })}
      </div>
      <ShovelButton />
    </div>
  );
}

function pick(speciesId: string) {
  const { card, pickCard } = useBattle.getState();
  pickCard(card === speciesId ? null : speciesId);
}
