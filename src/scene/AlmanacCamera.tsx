import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { MathUtils, Vector3, type PerspectiveCamera } from 'three';
import { getZombie } from '@/content/zombies';
import { damp } from '@/core/math';
import { useAlmanac } from '@/state/almanacStore';
import { useWorld } from '@/state/worldContext';
import { fitShow } from './fitShow';

const FOV = 38;
const PITCH = MathUtils.degToRad(6);
/** Até onde a câmera acompanha o mouse, em radianos. */
const PEEK = { x: 0.13, y: 0.05 };

interface Subject {
  /** O meio do que precisa aparecer. */
  center: Vector3;
  width: number;
  height: number;
}

/** A planta e o zumbi de papelão, lado a lado. */
const PLANT: Subject = { center: new Vector3(0.9, 0.72, 0), width: 4.3, height: 2.1 };
const ZOMBIE: Subject = { center: new Vector3(0, 0.82, 0), width: 2.7, height: 2.15 };
const BIG: Subject = { center: new Vector3(-0.1, 1.15, 0), width: 3.4, height: 3 };
/** O chefão é comprido, e o giro dele ainda vai para a esquerda. */
const BOSS: Subject = { center: new Vector3(-0.35, 1.25, 0), width: 5, height: 3.3 };
const BALLOON: Subject = { center: new Vector3(0, 1.3, 0), width: 2.9, height: 3.2 };
/** O salto precisa de espaço em cima e dos lados. */
const VAULT: Subject = { center: new Vector3(-0.1, 1.3, 0), width: 3.7, height: 3.2 };

function subjectOf(zombieId: string): Subject {
  const { boss, tooBig, balloon, vault } = getZombie(zombieId);
  if (boss) return BOSS;
  if (tooBig) return BIG;
  if (vault) return VAULT;
  return balloon ? BALLOON : ZOMBIE;
}

/** Enquadra o personagem no espaço que o livro deixa livre e acompanha o mouse de leve. */
export function AlmanacCamera() {
  const world = useWorld();
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const size = useThree((state) => state.size);
  const space = useAlmanac((state) => state.space);
  const page = useAlmanac((state) => state.page);
  const zombieId = useAlmanac((state) => state.zombieId);
  const plantId = useAlmanac((state) => state.plantId);
  const now = useRef({ x: 0, y: 0, distance: 0, center: new Vector3(), zoom: 1.5 });
  const subject = page === 'zombies' ? subjectOf(zombieId) : PLANT;
  const free = space ?? { x: 0, y: 0, width: size.width, height: size.height };
  const { distance, shift } = fitShow({ screen: size, free, subject, fov: FOV });

  useEffect(() => {
    world.camera = camera;
    camera.fov = FOV;
    camera.near = 0.1;
    camera.far = 240;
    camera.setViewOffset(size.width, size.height, shift.x, shift.y, size.width, size.height);
    return () => camera.clearViewOffset();
  }, [world, camera, size, shift.x, shift.y]);

  // cada personagem novo chega com um pequeno avanço da câmera
  useEffect(() => {
    if (!world.calm) now.current.zoom = Math.max(now.current.zoom, 1.16);
  }, [world, plantId, zombieId]);

  useFrame((_, realDt) => {
    const dt = Math.min(realDt, 0.05);
    const view = now.current;
    const isFirst = !view.distance;
    const speed = isFirst || world.calm ? 1e3 : 5;
    view.distance = damp(view.distance, distance, speed, dt);
    view.center.lerp(subject.center, 1 - Math.exp(-speed * dt));
    view.zoom = damp(view.zoom, 1, 3, dt);
    const { pointer, calm } = world;
    view.x = damp(view.x, calm ? 0 : pointer.x * PEEK.x, 3, dt);
    view.y = damp(view.y, calm ? 0 : pointer.y * PEEK.y, 3, dt);
    const reach = view.distance * view.zoom;
    const pitch = PITCH - view.y;
    camera.position
      .set(Math.sin(view.x) * Math.cos(pitch), Math.sin(pitch), Math.cos(view.x) * Math.cos(pitch))
      .multiplyScalar(reach)
      .add(view.center);
    camera.lookAt(view.center);
  });
  return null;
}
