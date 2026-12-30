import { useEffect, useState, type ReactNode } from 'react';
import { Vector3 } from 'three';
import { BATTLE_SOUNDS } from '@/content/battle/sounds';
import { INTERACTION_SOUNDS, INTERACTIONS } from '@/content/interactions';
import { getSpecies, loadSpecies } from '@/content/plants';
import type { ScenarioDefinition } from '@/content/scenarios/types';
import { loadZombieLook } from '@/content/zombies/look';
import type { Battle } from '@/domain/battle/Battle';
import { GardenWorld } from '@/engine/world/GardenWorld';
import { useBattle } from './battleStore';
import { useGame, usePlants, useScenario } from './gameStore';
import { WorldContext } from './worldContext';

const SLOW_MOTION = 0.3;

const createWorld = (scenario: ScenarioDefinition, battle: Battle | null) =>
  new GardenWorld(scenario, {
    sun: new Vector3(...scenario.light.sun.position),
    // na batalha ninguém para de lutar para cutucar a vizinha
    interactions: battle ? [] : INTERACTIONS,
    battle,
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
  });

/** Cria o mundo do cenário atual e faz a ponte entre ele e a store. Trocar de cenário troca o mundo. */
export function WorldProvider({ children }: { children: ReactNode }) {
  const scenario = useScenario();
  const run = useBattle((state) => state.run);
  return (
    <ScenarioWorld key={`${scenario.id}-${run}`} scenario={scenario}>
      {children}
    </ScenarioWorld>
  );
}

function ScenarioWorld({
  scenario,
  children,
}: {
  scenario: ScenarioDefinition;
  children: ReactNode;
}) {
  const battle = useBattle((state) => state.battle);
  const paused = useBattle((state) => state.paused);
  const [world] = useState(() => createWorld(scenario, battle));
  const slowMotion = useGame((state) => state.slowMotion);
  const plants = usePlants();
  const soundOn = useGame((state) => state.soundOn);
  const inUse = battle?.level.cards ?? plants.map((plant) => plant.speciesId);
  const speciesIds = [...new Set(inUse)].sort().join();
  const speed = battle ? (paused ? 0 : 1) : slowMotion ? SLOW_MOTION : 1;

  useEffect(() => {
    // no console do navegador: gardendless.actor('...').perform('happy')
    if (import.meta.env.DEV) Object.assign(window, { gardendless: world });
    return world.start();
  }, [world]);

  // motor -> tela
  useEffect(() => {
    const { setAction, setSpeech } = useGame.getState();
    const stops = [
      world.events.on('action', ({ plantId, action }) => setAction(plantId, action)),
      world.events.on('speech', setSpeech),
    ];
    return () => stops.forEach((stop) => stop());
  }, [world]);

  // tela -> motor
  useEffect(() => world.setTimeScale(speed), [world, speed]);
  useEffect(() => world.audio.setEnabled(soundOn), [world, soundOn]);
  useEffect(() => {
    const { battle: stage } = world;
    if (stage) {
      void world.audio.load('battle', BATTLE_SOUNDS);
      const loading = stage.rules.level.cards.map((speciesId) => loadSpecies(speciesId));
      void Promise.all([loadZombieLook(), Promise.allSettled(loading)]).then(([look]) =>
        stage.begin(look),
      );
    }
    if (!stage) void world.audio.load('interactions', INTERACTION_SOUNDS);
    for (const id of speciesIds.split(',').filter(Boolean)) {
      void world.audio.load(id, getSpecies(id).sounds);
    }
  }, [world, speciesIds]);

  return <WorldContext value={world}>{children}</WorldContext>;
}
