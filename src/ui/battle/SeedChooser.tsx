import { useState } from 'react';
import { FAMILIES } from '@/content/families';
import { getSpecies } from '@/content/plants';
import { getZombie } from '@/content/zombies';
import type { Battle } from '@/domain/battle/Battle';
import { useBattle } from '@/state/battleStore';
import { useGame } from '@/state/gameStore';
import { PlantCard } from '../PlantCard';
import { WoodButton } from '../WoodButton';
import { SunIcon } from './SunIcon';

/**
 * Antes da fase: a pessoa escolhe as plantas que leva, começando com as da última vez. Os zumbis que vêm aí
 * esperam na calçada, ao lado; quem os mostra é `ZombieLineup`.
 */
export function SeedChooser({ battle, onBack }: { battle: Battle; onBack(): void }) {
  const { name, cards, slots = 0, waves } = battle.level;
  const { hand, begin } = useBattle();
  const portraits = useGame((state) => state.portraits);
  const [chosen, setChosen] = useState(() => hand.filter((id) => cards.includes(id)));
  /** A planta da ficha: a última em que a pessoa mexeu. */
  const [shown, setShown] = useState(chosen[0] ?? cards[0]);
  const full = chosen.length >= slots;
  const zombies = [...new Set(waves.flatMap((wave) => wave.zombies))].map(
    (id) => getZombie(id).name,
  );

  const toggle = (speciesId: string) => {
    setShown(speciesId);
    setChosen((ids) => {
      if (ids.includes(speciesId)) return ids.filter((id) => id !== speciesId);
      return ids.length < slots ? [...ids, speciesId] : ids;
    });
  };
  const card = (speciesId: string, number: number, selected: boolean) => {
    const { name: plant, family, battle: stats } = getSpecies(speciesId);
    return (
      <PlantCard
        key={speciesId}
        name={`${plant}, ${stats.cost} de sol`}
        number={number}
        colors={FAMILIES[family].colors}
        portrait={portraits[speciesId]}
        selected={selected}
        dimmed={full && !chosen.includes(speciesId)}
        onSelect={() => toggle(speciesId)}
        onHover={(element) => element && setShown(speciesId)}
      >
        <span className="plant-card__cost">{stats.cost}</span>
      </PlantCard>
    );
  };

  return (
    <>
      <section className="chooser" aria-label={`${name}: escolha suas plantas`}>
        <div className="chooser__hand" role="group" aria-label="Plantas escolhidas">
          {Array.from({ length: slots }, (_, i) => (
            <div className="chooser__slot" key={i}>
              {chosen[i] && card(chosen[i], i + 1, false)}
            </div>
          ))}
        </div>
        <div className="chooser__book">
          <PlantSheet speciesId={shown} portrait={portraits[shown]} />
          <div className="chooser__cards" role="group" aria-label="Todas as plantas">
            {cards.map((id, i) => card(id, i + 1, chosen.includes(id)))}
          </div>
        </div>
      </section>
      <p className="chooser__title">{name}</p>
      <p className="chooser__zombies">Zumbis desta fase: {zombies.join(', ')}.</p>
      <div className="chooser__buttons">
        <WoodButton name="Voltar" theme="wood" onClick={onBack}>
          Voltar
        </WoodButton>
        <WoodButton
          name="Começar"
          theme="green"
          disabled={!chosen.length}
          onClick={() => begin(chosen)}
        >
          Começar ({chosen.length} de {slots})
        </WoodButton>
      </div>
    </>
  );
}

/** A ficha de uma planta: retrato, o que ela faz, preço e recarga. */
function PlantSheet({ speciesId, portrait }: { speciesId: string; portrait?: string }) {
  const { name, about, family, battle } = getSpecies(speciesId);
  const [top, bottom] = FAMILIES[family].colors;
  return (
    <div className="sheet" aria-live="polite">
      <h2>{name}</h2>
      <div className="sheet__portrait" style={{ background: `linear-gradient(${top}, ${bottom})` }}>
        {portrait && <img src={portrait} alt="" draggable={false} />}
      </div>
      <p>{about}</p>
      <dl>
        <div>
          <dt>
            <SunIcon />
            <span>Preço</span>
          </dt>
          <dd>{battle.cost}</dd>
        </div>
        <div>
          <dt>Recarga</dt>
          <dd>{battle.recharge.toLocaleString('pt-BR')} s</dd>
        </div>
      </dl>
    </div>
  );
}
