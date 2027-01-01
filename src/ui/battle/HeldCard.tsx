import { useEffect, useRef } from 'react';
import { stage } from '@/core/stage';
import { FIGURE } from '@/engine/render/portrait';
import { useGame } from '@/state/gameStore';
import { useWorld } from '@/state/worldContext';

/** A planta escolhida acompanha o mouse até ser plantada. No toque não há o que acompanhar. */
export function HeldCard({ speciesId }: { speciesId: string }) {
  const world = useWorld();
  const figure = useGame((state) => state.figures[speciesId]);
  const image = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const place = (x: number, y: number) => {
      const { current } = image;
      if (!current) return;
      // do mesmo tamanho que ela vai ter no gramado, com os pés no mouse
      const pixels = world.toScreen(1, 0, 0).x - world.toScreen(0, 0, 0).x;
      const size = FIGURE.size * pixels;
      current.style.width = `${size}px`;
      current.style.transform = `translate(${x - size / 2}px, ${y - size * FIGURE.feet + size * 0.08}px)`;
    };
    const { x, y } = world.pointer;
    const { width, height } = stage();
    place(((x + 1) / 2) * width, ((1 - y) / 2) * height);
    const onMove = (event: PointerEvent) =>
      event.pointerType === 'mouse' && place(event.clientX - stage().left, event.clientY);
    addEventListener('pointermove', onMove);
    return () => removeEventListener('pointermove', onMove);
  }, [world, figure]);

  if (!figure) return null;
  return <img ref={image} className="held-card" src={figure} alt="" draggable={false} />;
}
