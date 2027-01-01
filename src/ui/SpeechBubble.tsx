import { useEffect, useRef } from 'react';
import { stage } from '@/core/stage';
import { clamp } from '@/core/math';
import { useGame } from '@/state/gameStore';
import { useWorld, useWorldEvent } from '@/state/worldContext';

const HEIGHT = { water: 1.15, land: 1.32 };

/** Balão de fala que acompanha a planta na tela. */
export function SpeechBubble() {
  const world = useWorld();
  const speech = useGame((state) => state.speech);
  const bubble = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!speech) return;
    const timer = setTimeout(() => useGame.getState().setSpeech(null), speech.seconds * 1000);
    return () => clearTimeout(timer);
  }, [speech]);

  // segue a planta mexendo direto no estilo: a cada quadro, passar pelo React seria desperdício
  useWorldEvent('frame', () => {
    const actor = world.actor(speech?.plantId);
    if (!actor || !bubble.current) return;
    const { x, z } = actor.position;
    const point = world.toScreen(x, actor.inWater ? HEIGHT.water : HEIGHT.land, z);
    const left = clamp(point.x, 90, stage().width - 90);
    const top = Math.max(110, point.y);
    bubble.current.style.transform = `translate(${left}px, ${top}px) translate(-50%, -100%)`;
    bubble.current.style.visibility = 'visible';
  });

  if (!speech) return null;
  return (
    <div
      key={speech.text}
      ref={bubble}
      role="status"
      className={`speech-bubble ${speech.text.length < 3 ? 'speech-bubble--short' : ''}`}
    >
      {speech.text}
    </div>
  );
}
