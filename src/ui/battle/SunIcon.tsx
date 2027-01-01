import { TAU } from '@/core/math';

const RAYS = Array.from({ length: 10 }, (_, i) => {
  const angle = (i / 10) * TAU;
  const at = (radius: number, turn: number) =>
    `${(32 + radius * Math.cos(angle + turn)).toFixed(1)} ${(32 + radius * Math.sin(angle + turn)).toFixed(1)}`;
  return `M${at(16, -0.24)}L${at(i % 2 ? 30 : 25.5, 0)}L${at(16, 0.24)}Z`;
}).join('');

/** O sol que vale como dinheiro na batalha, com as cores do que cai no gramado (`sunBall.ts`). */
export function SunIcon() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d={RAYS} fill="#ffd850" stroke="#b04a08" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="32" cy="32" r="17.5" fill="#ff8514" stroke="#b04a08" strokeWidth="2.4" />
      <circle cx="32" cy="32" r="15.6" fill="#ffc229" />
      <circle cx="32" cy="32" r="12.8" fill="#ffeb6b" />
      <circle cx="32" cy="32" r="8.4" fill="#fffedb" />
    </svg>
  );
}
