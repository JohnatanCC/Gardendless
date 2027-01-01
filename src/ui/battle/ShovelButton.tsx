import { useEffect } from 'react';
import { useBattle } from '@/state/battleStore';

/** A pá, ao lado das cartas. A tecla P também pega e devolve. */
export function ShovelButton() {
  const digging = useBattle((state) => state.digging);
  const toggleShovel = useBattle((state) => state.toggleShovel);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'p' || event.repeat) return;
      if (!event.ctrlKey && !event.metaKey && !event.altKey) toggleShovel();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [toggleShovel]);

  return (
    <button
      type="button"
      className="shovel"
      aria-pressed={digging}
      aria-label="Pá: arranca uma planta"
      title="Pá (tecla P)"
      onClick={toggleShovel}
    >
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <g transform="rotate(38 32 32)" stroke="#2a1710" strokeWidth="2.8" strokeLinejoin="round">
          <path d="M29 20h6v20h-6z" fill="#d28b45" />
          <path
            fillRule="evenodd"
            d="M32 3a9 9 0 1 0 .01 0zM32 8.500a3.500 3.500 0 1 1-.01 0z"
            fill="#dc473d"
          />
          <path d="M21.500 38h21q2 16-10.500 23-12.500-7-10.500-23z" fill="#c6d2d9" />
          <path d="M26.500 42.500q-.5 7 3 11.500" fill="none" stroke="#fff" strokeLinecap="round" />
        </g>
      </svg>
      <kbd>P</kbd>
    </button>
  );
}
