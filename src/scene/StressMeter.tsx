import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';

const WINDOW = 1000;

/** Mostra fps, chamadas de desenho e triângulos no título da aba durante o teste de carga. */
export function StressMeter() {
  const count = useRef({ frames: 0, since: 0 });
  useFrame(({ gl }) => {
    const now = performance.now();
    const { current } = count;
    current.frames++;
    if (now - current.since < WINDOW) return;
    const fps = (current.frames * 1000) / (now - current.since);
    const { calls, triangles } = gl.info.render;
    document.title = `${fps.toFixed(0)} fps · ${calls} chamadas · ${(triangles / 1e6).toFixed(2)} mi`;
    current.frames = 0;
    current.since = now;
  });
  return null;
}
