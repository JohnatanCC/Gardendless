import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { MENU_MUSIC, musicFor } from '@/content/battle/music';
import { BATTLE_SOUNDS } from '@/content/battle/sounds';
import { INTERACTION_SOUNDS, INTERACTIONS } from '@/content/interactions';
import { getSpecies, loadSpecies } from '@/content/plants';
import { loadZombieLooks } from '@/content/zombies/look';
import { AudioEngine } from '@/engine/audio/AudioEngine';
import { GardenWorld } from '@/engine/world/GardenWorld';
import { useAlmanac } from './almanacStore';
import { useBattle } from './battleStore';
import { useBoot } from './bootStore';
import { useGame, usePlants, useScenario } from './gameStore';
import { useScreen } from './screenStore';
import { useIsShown } from './travel';
import { WorldContext } from './worldContext';

const SLOW_MOTION = 0.3;

/**
 * Cria o mundo do lugar atual e faz a ponte entre ele e a store. Trocar de lugar troca o mundo, mas a
 * tela 3D e o som são os mesmos do começo ao fim: refazê-los travava o jogo por quase dois segundos.
 */
export function WorldProvider({ children }: { children: ReactNode }) {
  const scenario = useScenario();
  const battle = useBattle((state) => state.battle);
  const page = useAlmanac((state) => state.page);
  const screen = useScreen((state) => state.screen);
  const [audio] = useState(() => new AudioEngine());
  // na batalha ninguém para de lutar para cutucar a vizinha, e no almanaque não há vizinha
  const isGarden = !battle && !page && screen === 'garden';
  const world = useMemo(
    () =>
      new GardenWorld(scenario, {
        audio,
        interactions: isGarden ? INTERACTIONS : [],
        battle,
        calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
      }),
    [scenario, battle, audio, isGarden],
  );
  const studied = useAlmanac((state) => state.plantId);
  const paused = useBattle((state) => state.paused);
  const status = useBattle((state) => state.status);
  const slowMotion = useGame((state) => state.slowMotion);
  const plants = usePlants();
  const soundOn = useGame((state) => state.soundOn);
  const isShown = useIsShown();
  // os zumbis do almanaque levam os tiros da Dispara-ervilha
  const onPage = page && [page === 'plants' ? studied : 'dispara-ervilha'];
  const inUse = onPage ?? battle?.level.cards ?? plants.map((plant) => plant.speciesId);
  const speciesIds = [...new Set(inUse)].sort().join();
  const running = battle ? (paused ? 0 : 1) : slowMotion && isGarden ? SLOW_MOTION : 1;
  const speed = isShown ? running : 0;

  useEffect(() => audio.start(), [audio]);
  useEffect(() => void useBoot.getState().load(audio), [audio]);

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
      () => setSpeech(null),
    ];
    return () => stops.forEach((stop) => stop());
  }, [world]);

  // tela -> motor
  useEffect(() => world.setTimeScale(speed), [world, speed]);
  useEffect(() => audio.setEnabled(soundOn), [audio, soundOn]);
  useEffect(() => {
    const levelId = battle?.level.id;
    const calmPlace = page || screen === 'garden' ? null : MENU_MUSIC;
    audio.playMusic(levelId ? musicFor(levelId, status) : calmPlace);
  }, [audio, battle, status, page, screen]);
  useEffect(() => audio.duckMusic(paused), [audio, paused]);
  useEffect(() => {
    const { battle: stage } = world;
    void audio.load('battle', BATTLE_SOUNDS);
    if (stage) {
      const { cards, waves } = stage.rules.level;
      const zombies = loadZombieLooks(waves.flatMap((wave) => wave.zombies));
      const loading = cards.map((speciesId) => loadSpecies(speciesId));
      Promise.all([zombies, Promise.allSettled(loading)]).then(
        ([looks]) => stage.begin(looks),
        (error: unknown) => {
          console.error('Os zumbis não carregaram:', error);
          useBattle.getState().failLoading(stage.rules);
        },
      );
    }
    if (isGarden) void audio.load('interactions', INTERACTION_SOUNDS);
    for (const id of speciesIds.split(',').filter(Boolean)) {
      void audio.load(id, getSpecies(id).sounds);
    }
  }, [world, audio, isGarden, speciesIds]);

  return <WorldContext value={world}>{children}</WorldContext>;
}
