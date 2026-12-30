import type { ReactNode } from 'react';
import './battle.css';

/** Quadro de papel no meio da tela, com um título e botões. */
export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="battle-panel" role="dialog" aria-label={title}>
      <div className="battle-panel__card">
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}
