import { useEffect, useState } from 'react';
import type { Battle } from '@/domain/battle/Battle';
import { useWorld, useWorldEvent } from '@/state/worldContext';

const WORDS = ['Preparar...', 'Apontar...', 'Plantar!'];
/** Segundos de cada palavra. A fase já está correndo, então elas passam depressa. */
const BEAT = 0.75;

/** A contagem do começo da fase, no tempo das regras: para com a pausa. */
export function Opening({ battle }: { battle: Battle }) {
  // antes de as regras começarem a correr, ainda não há palavra nenhuma
  const beatNow = () => (battle.time ? Math.floor(battle.time / BEAT) : -1);
  const [beat, setBeat] = useState(beatNow);
  const world = useWorld();
  useEffect(() => {
    if (WORDS[beat]) world.battle?.say(beat === WORDS.length - 1 ? 'go' : 'ready');
  }, [world, beat]);
  useWorldEvent('frame', () => {
    const now = Math.min(beatNow(), WORDS.length);
    if (now !== beat) setBeat(now);
  });
  if (!WORDS[beat]) return null;
  return (
    <p className="battle-opening" key={beat}>
      {WORDS[beat]}
    </p>
  );
}
