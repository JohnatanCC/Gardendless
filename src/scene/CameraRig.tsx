import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { MathUtils, Vector3, type PerspectiveCamera } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useBattle } from '@/state/battleStore';
import { useGame, useScenario, useSelectedPlant } from '@/state/gameStore';
import { useWorld } from '@/state/worldContext';
import { getShot } from './cameraShots';

interface Move {
  fromPosition: Vector3;
  fromTarget: Vector3;
  toPosition: Vector3;
  toTarget: Vector3;
  progress: number;
  seconds: number;
}

/** Leva a câmera até a vista escolhida e deixa a pessoa girar em volta quando quiser. */
export function CameraRig() {
  const world = useWorld();
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const size = useThree((state) => state.size);
  const surface = useThree(
    (state) => (state.events.connected ?? state.gl.domElement) as HTMLElement,
  );
  const scenario = useScenario();
  const plants = useGame((state) => state.plants);
  const chosenView = useGame((state) => state.view);
  const choosing = useBattle((state) => state.status === 'choosing');
  const view = chosenView === 'battle' && choosing ? 'lineup' : chosenView;
  const selected = useSelectedPlant();

  const controls = useRef<OrbitControls | null>(null);
  const move = useRef<Move | null>(null);
  /** A primeira vista chega de um pouco mais longe, como uma abertura. */
  const hasOpened = useRef(false);
  /** Quanto o tremor tirou a câmera do lugar neste quadro. */
  const shift = useRef(new Vector3());
  const aspect = size.width / size.height;
  const tall = aspect < 0.85;

  useEffect(() => {
    world.camera = camera;
    const orbit = new OrbitControls(camera, surface);
    orbit.enableDamping = true;
    orbit.enablePan = false;
    orbit.minDistance = 2.6;
    // na batalha a distância sai do tamanho da tela
    orbit.maxDistance = world.battle ? Infinity : 17;
    orbit.minPolarAngle = world.battle ? 0 : 0.55;
    orbit.maxPolarAngle = 1.5;
    orbit.minAzimuthAngle = -0.62;
    orbit.maxAzimuthAngle = 0.62;
    orbit.addEventListener('start', () => {
      move.current = null;
      useGame.getState().setView(null);
    });
    // na batalha a vista é fixa, para um clique torto não virar o gramado
    orbit.enabled = !world.battle;
    controls.current = orbit;
    return () => {
      orbit.dispose();
      controls.current = null;
    };
  }, [world, camera, surface]);

  // no jardim, mantém a mesma largura de jardim visível em qualquer formato de tela
  useEffect(() => {
    if (world.battle) return;
    const width = tall ? 31 : 46;
    const fov = 2 * Math.atan(Math.tan(MathUtils.degToRad(width / 2)) / aspect);
    camera.fov = MathUtils.clamp(MathUtils.radToDeg(fov), 30, 60);
    // a câmera é a mesma do jogo todo, e a da batalha enxerga outra distância
    camera.near = 0.1;
    camera.far = 140;
    camera.updateProjectionMatrix();
  }, [world, camera, aspect, tall]);

  // de perto, a câmera segue a planta; nas outras vistas, mudar a planta não mexe nela
  const followed =
    view === 'close' && selected ? `${selected.id}:${JSON.stringify(selected.cell)}` : '';
  // o gramado da batalha precisa caber inteiro, então mudar a janela refaz a conta
  const fitted = view === 'battle' || view === 'lineup' ? `${size.width}x${size.height}` : '';
  useEffect(() => {
    if (!view || !controls.current) return;
    const { pool, calm } = world;
    const shot = getShot(view, {
      scenario,
      plants,
      selected,
      poolCenter: pool.center,
      tall,
      screen: size,
    });
    if (!shot) return;
    if (shot.fov) {
      camera.fov = shot.fov;
      // ela fica longe e com pouca abertura: precisa enxergar até o céu
      camera.near = 20;
      camera.far = 420;
      camera.updateProjectionMatrix();
    }
    const { target } = controls.current;
    const isFirst = !hasOpened.current;
    hasOpened.current = true;
    const toPosition = new Vector3(...shot.position);
    const toTarget = new Vector3(...shot.target);
    if (isFirst) {
      camera.position.copy(toPosition).add(new Vector3(1.5, 1.5, 3));
      target.copy(toTarget);
    }
    move.current = {
      fromPosition: camera.position.clone(),
      fromTarget: target.clone(),
      toPosition,
      toTarget,
      progress: 0,
      seconds: calm ? 0.001 : isFirst ? 2 : 1.1,
    };
    // só estas mudanças pedem um movimento novo; `plants` e `selected` chegam por `followed`,
    // e `size` por `fitted`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, followed, fitted, tall, world, camera, scenario]);

  useFrame((_, dt) => {
    const orbit = controls.current;
    if (!orbit) return;
    // tira o tremor do quadro anterior, senão ele se acumularia
    camera.position.sub(shift.current);
    const going = move.current;
    if (going) {
      going.progress = Math.min(1, going.progress + Math.min(dt, 0.05) / going.seconds);
      const k = 1 - (1 - going.progress) ** 3;
      camera.position.lerpVectors(going.fromPosition, going.toPosition, k);
      orbit.target.lerpVectors(going.fromTarget, going.toTarget, k);
      if (going.progress >= 1) move.current = null;
    }
    orbit.update();
    const { x, y } = world.quake.offset;
    shift.current.set(x, y, 0).applyQuaternion(camera.quaternion);
    camera.position.add(shift.current);
  });

  return null;
}
