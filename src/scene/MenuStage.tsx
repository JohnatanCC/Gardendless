import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { MathUtils, type PerspectiveCamera } from 'three';
import { LEVELS, newcomerOf } from '@/content/levels';
import { damp } from '@/core/math';
import { GardenGate } from '@/engine/menu/GardenGate';
import { LevelYard, yardShape } from '@/engine/menu/LevelYard';
import type { MenuScene } from '@/engine/menu/spot';
import { disposeObject } from '@/engine/render/cartoonMesh';
import { useBoot } from '@/state/bootStore';
import { useGame } from '@/state/gameStore';
import { useProgress } from '@/state/progressStore';
import { useScreen, type Screen } from '@/state/screenStore';
import { useWorld, useWorldEvent } from '@/state/worldContext';
import { isSmallScreen } from './device';

const FOV = 34;
/** Até onde a câmera acompanha o mouse, em radianos. */
const PEEK = { x: 0.07, y: 0.03 };

/** O que precisa caber na tela. */
interface Subject {
  center: readonly [x: number, y: number, z: number];
  width: number;
  height: number;
  /** Quanto a câmera olha de cima, em graus. */
  pitch: number;
}

/** O menu: a entrada do jogo ou o cemitério das fases. */
export function MenuStage({ screen }: { screen: Screen }) {
  const tall = useThree(({ size }) => size.width < size.height);
  // as placas são escritas com a letra do jogo, que precisa ter chegado
  const isLoaded = useBoot(({ stage }) => stage === 'warming' || stage === 'ready');
  const yard = yardShape(tall, LEVELS.length);
  const subject: Subject =
    screen === 'levels'
      ? {
          center: [0, yard.height / 2 + 0.1, -0.8],
          width: yard.width + (tall ? 0.3 : 1.5),
          height: yard.height + (tall ? 2.2 : 1.5),
          pitch: 9,
        }
      : tall
        ? { center: [0, 3.35, 0], width: 4.5, height: 7.6, pitch: 5 }
        : { center: [0, 1.95, 0], width: 10.3, height: 5.3, pitch: 5 };
  return (
    <>
      <MenuCamera subject={subject} />
      {isLoaded && (screen === 'levels' ? <Yard tall={tall} /> : <Gate tall={tall} />)}
    </>
  );
}

function Gate({ tall }: { tall: boolean }) {
  const won = useProgress((state) => state.won);
  const soundOn = useGame((state) => state.soundOn);
  const count = LEVELS.filter(({ id }) => won.includes(id)).length;
  const gate = useMemo(
    () =>
      new GardenGate({
        tall,
        lowDetail: isSmallScreen(),
        soundOn: useGame.getState().soundOn,
        won: count,
        levels: LEVELS.length,
      }),
    [tall, count],
  );
  useEffect(() => void (gate.soundOn = soundOn), [gate, soundOn]);
  return <Show show={gate} />;
}

function Yard({ tall }: { tall: boolean }) {
  const won = useProgress((state) => state.won);
  const yard = useMemo(() => {
    const { portraits } = useGame.getState();
    const next = LEVELS.find(({ id }) => !won.includes(id));
    const stones = LEVELS.map((level, i) => ({
      id: level.id,
      number: i + 1,
      portrait: portraits[newcomerOf(level)],
      won: won.includes(level.id),
      isNext: level === next,
    }));
    return new LevelYard(stones, tall);
  }, [won, tall]);
  return <Show show={yard} />;
}

/** Põe a cena no mundo e conta à tela onde ficam os botões. */
function Show({ show }: { show: MenuScene }) {
  useWorldEvent('frame', (frame) => {
    show.hot = useScreen.getState().hot;
    show.update(frame);
  });
  useEffect(() => {
    useScreen.setState({ spots: show.spots });
    return () => {
      useScreen.setState({ spots: [] });
      disposeObject(show.object, { textures: true });
    };
  }, [show]);
  return <primitive object={show.object} />;
}

function MenuCamera({ subject }: { subject: Subject }) {
  const world = useWorld();
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const { width, height } = useThree((state) => state.size);
  const view = useRef({ x: 0, y: 0 });
  useEffect(() => {
    world.camera = camera;
    camera.fov = FOV;
    camera.near = 0.1;
    camera.far = 240;
    camera.updateProjectionMatrix();
  }, [world, camera]);

  useFrame((_, realDt) => {
    const dt = Math.min(realDt, 0.05);
    const { pointer, calm } = world;
    const now = view.current;
    now.x = damp(now.x, calm ? 0 : pointer.x * PEEK.x, 3, dt);
    now.y = damp(now.y, calm ? 0 : pointer.y * PEEK.y, 3, dt);
    const half = Math.tan(MathUtils.degToRad(FOV / 2));
    const distance = Math.max(subject.height, (subject.width * height) / width) / 2 / half;
    const pitch = MathUtils.degToRad(subject.pitch) - now.y;
    const [x, y, z] = subject.center;
    camera.position.set(
      x + Math.sin(now.x) * Math.cos(pitch) * distance,
      y + Math.sin(pitch) * distance,
      z + Math.cos(now.x) * Math.cos(pitch) * distance,
    );
    camera.lookAt(x, y, z);
  });
  return null;
}
