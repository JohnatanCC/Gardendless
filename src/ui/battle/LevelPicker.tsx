import { useEffect } from 'react';
import { LEVELS } from '@/content/levels';
import { playLevel } from '@/state/playLevel';
import { useProgress } from '@/state/progressStore';
import { HUD_INK } from '../art/theme';
import { WoodButton } from '../WoodButton';
import { Panel } from './Panel';

/** Escolha da fase. As vencidas ganham uma estrela. */
export function LevelPicker({ onClose }: { onClose(): void }) {
  const won = useProgress((state) => state.won);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <Panel title="Jardim de dia">
      <div className="battle-panel__levels">
        {LEVELS.map(({ id, name }, i) => {
          const isWon = won.includes(id);
          return (
            <div className="level" key={id}>
              <WoodButton
                name={id}
                theme={isWon ? 'green' : 'orange'}
                aria-label={isWon ? `${name}, já vencida` : name}
                onClick={() => playLevel(id)}
              >
                {i + 1}
              </WoodButton>
              <Star filled={isWon} />
            </div>
          );
        })}
      </div>
      <div className="battle-panel__buttons">
        <WoodButton name="Fechar" theme="wood" onClick={onClose}>
          Fechar
        </WoodButton>
      </div>
    </Panel>
  );
}

function Star({ filled }: { filled: boolean }) {
  return (
    <svg className="level__star" viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M16 3l4 8.6 9.2 1.1-6.8 6.4 1.8 9.3L16 23.8l-8.2 4.6 1.8-9.3-6.8-6.4 9.2-1.1z"
        fill={filled ? '#ffd23d' : '#d9bf8b'}
        stroke={filled ? HUD_INK : '#b0925c'}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
