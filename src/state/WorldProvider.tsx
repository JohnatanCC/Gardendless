import { useEffect, useState, type ReactNode } from 'react';
import { Vector3 } from 'three';
import { INTERACTION_SOUNDS, INTERACTIONS } from '@/content/interactions';
import { getSpecies } from '@/content/plants';
import type { ScenarioDefinition } from '@/content/scenarios/types';
import { GardenWorld } from '@/engine/world/GardenWorld';
import { useGame, useScenario } from './gameStore';
import { WorldContext } from './worldContext';

const SLOW_MOTION = 0.3;

const createWorld = (scenario: ScenarioDefinition) =>
  new GardenWorld(scenario, {
    sun: new Vector3(...scenario.light.sun.position),
    interactions: INTERACTIONS,
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
  });

/** Cria o mundo do cenário atual e faz a ponte entre ele e a store. Trocar de cenário troca o mundo. */
export function WorldProvider({ children }: { children: ReactNode }) {
  const scenario = useScenario();
  return (
    <ScenarioWorld key={scenario.id} scenario={scenario}>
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
  const [world] = useState(() => createWorld(scenario));
  const slowMotion = useGame((state) => state.slowMotion);
  const soundOn = useGame((state) => state.soundOn);
  const speciesIds = useGame((state) =>
    [...new Set(state.plants.map((plant) => plant.speciesId))].sort().join(),
  );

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
  useEffect(() => world.setTimeScale(slowMotion ? SLOW_MOTION : 1), [world, slowMotion]);
  useEffect(() => world.audio.setEnabled(soundOn), [world, soundOn]);
  useEffect(() => {
    void world.audio.load('interactions', INTERACTION_SOUNDS);
    for (const id of speciesIds.split(',').filter(Boolean)) {
      void world.audio.load(id, getSpecies(id).sounds);
    }
  }, [world, speciesIds]);

  return <WorldContext value={world}>{children}</WorldContext>;
}
