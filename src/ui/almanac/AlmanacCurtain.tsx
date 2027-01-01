import { useEffect } from 'react';
import { useAlmanac } from '@/state/almanacStore';
import './almanac.css';

/** Milissegundos até a tela estar coberta e até o cenário novo estar pronto para aparecer. */
const COVERED = 520;
const READY = 1500;

/** O dia vira noite, e a noite vira dia: cobre a tela enquanto o cenário troca. */
export function AlmanacCurtain() {
  const turning = useAlmanac((state) => state.turning);
  const swap = useAlmanac((state) => state.swap);
  const settle = useAlmanac((state) => state.settle);

  useEffect(() => {
    if (!turning) return;
    const timers = [setTimeout(swap, COVERED), setTimeout(settle, READY + 450)];
    return () => timers.forEach(clearTimeout);
  }, [turning, swap, settle]);

  if (!turning) return null;
  const night = turning.to === 'zombies';
  return (
    <div className={`curtain ${night ? 'curtain--night' : ''}`} role="status">
      <span className="curtain__label">{night ? 'Anoitecendo…' : 'Amanhecendo…'}</span>
      <svg className="curtain__wheel" viewBox="-100 -100 200 200" aria-hidden="true">
        <g stroke="#2a1710" strokeWidth="4" strokeLinejoin="round">
          <g transform="translate(0 -58)">
            {Array.from({ length: 9 }, (_, i) => (
              <path
                key={i}
                d="M-7 -27L0 -42L7 -27Z"
                fill="#ffb52e"
                transform={`rotate(${i * 40})`}
              />
            ))}
            <circle r="24" fill="#ffe25a" />
            <path d="M-9 -3v3M9 -3v3M-8 8q8 7 16 0" fill="none" strokeLinecap="round" />
          </g>
          <g transform="translate(0 58) rotate(180)">
            <circle r="30" fill="#fff3c9" />
            <circle cx="11" cy="-9" r="6" fill="#e3d09a" strokeWidth="0" />
            <circle cx="-13" cy="12" r="4" fill="#e3d09a" strokeWidth="0" />
            <path d="M-14 -3h9M5 1h9M-6 13q6 -6 12 0" fill="none" strokeLinecap="round" />
          </g>
        </g>
      </svg>
    </div>
  );
}
