import { TAU } from '@/core/math';
import { HUD_INK } from '../art/theme';

const RAYS = Array.from({ length: 10 }, (_, i) => {
  const angle = (i / 10) * TAU;
  const at = (radius: number, turn: number) =>
    `${(32 + radius * Math.cos(angle + turn)).toFixed(1)} ${(32 + radius * Math.sin(angle + turn)).toFixed(1)}`;
  return `M${at(17, -0.26)}L${at(i % 2 ? 26 : 29.5, 0)}L${at(17, 0.26)}Z`;
}).join('');

/** O sol que vale como dinheiro na batalha. */
export function SunIcon() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <g stroke={HUD_INK} strokeWidth="3" strokeLinejoin="round">
        <path d={RAYS} fill="#ffb02e" />
        <circle cx="32" cy="32" r="18" fill="#ffd93b" />
      </g>
      <circle cx="32" cy="34" r="12.5" fill="#ffe97a" />
      <path
        d="M21 27q4-7 11-7"
        fill="none"
        stroke="#fff"
        strokeWidth="3.4"
        strokeLinecap="round"
        opacity=".9"
      />
    </svg>
  );
}
