import { useId, type ReactNode } from 'react';
import { createRandom } from '@/core/random';
import { plaquePath } from './plaquePath';
import { HUD_INK, type PlaqueTheme } from './theme';

interface PlaqueProps {
  width: number;
  height: number;
  theme: PlaqueTheme;
  /** Mesma semente, mesma placa: ela não muda de forma quando a tela redesenha. */
  seed: number;
  /** Veios de madeira. */
  grain?: boolean;
}

/** Frente do botão: degradê, brilho e veios. */
export function PlaqueFace({ width: w, height: h, theme, seed, grain }: PlaqueProps) {
  const id = useId();
  if (!w || !h) return null;
  const path = plaquePath(w, h, createRandom(seed));
  const isLight = theme.text !== '#fff';
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h}>
      <PlaqueDefs id={id} path={path} top={theme.top} bottom={theme.bottom} />
      <path
        d={path}
        fill={`url(#${id}-fill)`}
        stroke={HUD_INK}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <g clipPath={`url(#${id}-clip)`}>
        {grain && (
          <path
            d={`M0 ${h * 0.36}q${w * 0.3} -6 ${w * 0.55} 1t${w * 0.5} -3M0 ${h * 0.7}q${w * 0.35} 5 ${w * 0.6} 0t${w * 0.45} 3`}
            fill="none"
            stroke={theme.side}
            strokeOpacity=".5"
            strokeWidth="2"
          />
        )}
        <path
          d={`M0 0H${w}V${h * 0.4}Q${w * 0.5} ${h * 0.52} 0 ${h * 0.44}Z`}
          fill="#fff"
          opacity={isLight ? 0.42 : 0.27}
        />
        <path
          d={`M7 ${h - 6}H${w - 8}`}
          stroke="#000"
          strokeOpacity=".13"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d={`M12 7.5H${w * 0.32}`}
          stroke="#fff"
          strokeOpacity={isLight ? 0.9 : 0.75}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx={w - 12} cy="8.6" r="1.9" fill="#fff" opacity=".85" />
      </g>
    </svg>
  );
}

/** Lateral do botão, um pouco mais embaixo que a frente. */
export function PlaqueSide({ width: w, height: h, theme, seed }: PlaqueProps) {
  if (!w || !h) return null;
  return (
    <svg viewBox={`0 0 ${w} ${h + 8}`} width={w} height={h + 8}>
      <path
        d={plaquePath(w, h, createRandom(seed))}
        transform="translate(0 6)"
        fill={theme.side}
        stroke={HUD_INK}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface DefsProps {
  id: string;
  path: string;
  top: string;
  bottom: string;
  diagonal?: boolean;
  children?: ReactNode;
}

/** Degradê e recorte de uma placa. */
export function PlaqueDefs({ id, path, top, bottom, diagonal, children }: DefsProps) {
  return (
    <defs>
      <linearGradient id={`${id}-fill`} x1="0" y1="0" x2={diagonal ? 1 : 0} y2="1">
        <stop offset="0" stopColor={top} />
        <stop offset="1" stopColor={bottom} />
      </linearGradient>
      <clipPath id={`${id}-clip`}>
        <path d={path} />
      </clipPath>
      {children}
    </defs>
  );
}
