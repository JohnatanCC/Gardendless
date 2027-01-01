import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import type { Turntable } from '@/engine/almanac/Turntable';
import { CLICK_SLACK } from './click';

/** Radianos por pixel: atravessar meia tela dá mais ou menos uma volta. */
const RATE = 0.0105;

/** Arrastar em qualquer lugar da cena gira o personagem. */
export function useSpin(turntable: Turntable) {
  const surface = useThree(
    (state) => (state.events.connected ?? state.gl.domElement) as HTMLElement,
  );
  useEffect(() => {
    let finger: { id: number; startX: number; x: number; at: number; spinning: boolean } | null =
      null;
    const onDown = (event: PointerEvent) => {
      if (finger || event.button) return;
      const { pointerId: id, clientX: x, timeStamp: at } = event;
      finger = { id, startX: x, x, at, spinning: false };
    };
    const onMove = (event: PointerEvent) => {
      if (!finger || event.pointerId !== finger.id) return;
      if (!finger.spinning) {
        if (Math.abs(event.clientX - finger.startX) <= CLICK_SLACK) return;
        finger.spinning = true;
        turntable.grab();
      }
      const seconds = (event.timeStamp - finger.at) / 1000;
      turntable.drag((event.clientX - finger.x) * RATE, seconds);
      finger.x = event.clientX;
      finger.at = event.timeStamp;
    };
    const onUp = (event: PointerEvent) => {
      if (!finger || event.pointerId !== finger.id) return;
      // parou antes de soltar: fica onde está, sem embalo
      if (finger.spinning) turntable.release(event.timeStamp - finger.at > 90);
      finger = null;
    };
    surface.addEventListener('pointerdown', onDown);
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onUp);
    return () => {
      surface.removeEventListener('pointerdown', onDown);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
    };
  }, [surface, turntable]);
}
