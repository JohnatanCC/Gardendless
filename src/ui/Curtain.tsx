import { useTravel } from '@/state/travel';
import './curtain.css';

/** O dia vira noite, e a noite vira dia: cobre a tela enquanto o lugar troca. */
export function Curtain() {
  const { phase, label, night } = useTravel();
  // a da abertura não tem legenda: quem cobre é a tela de carregamento
  if (phase === 'open' || !label) return null;
  return (
    <div className={`curtain curtain--${phase} ${night ? 'curtain--night' : ''}`} role="status">
      <span className="curtain__label">{label}</span>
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
