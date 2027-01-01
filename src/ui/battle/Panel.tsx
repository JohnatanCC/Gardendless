import type { ReactNode } from 'react';
import './battle.css';

interface Props {
  title: string;
  /** Espera um pouco para aparecer, para o fim da fase ser visto. */
  late?: boolean;
  children: ReactNode;
}

/** Quadro de papel no meio da tela, com um título e botões. */
export function Panel({ title, late, children }: Props) {
  return (
    <div
      className={`battle-panel ${late ? 'battle-panel--late' : ''}`}
      role="dialog"
      aria-label={title}
    >
      <div className="battle-panel__card">
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}
