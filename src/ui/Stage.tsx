import { useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { stage } from '@/core/stage';
import { assetUrl } from '@/engine/assets';
import './stage.css';

const onResize = (update: () => void) => {
  addEventListener('resize', update);
  return () => removeEventListener('resize', update);
};
const readStage = () => {
  const { left, width } = stage();
  return `${left} ${width}`;
};

/** Onde o jogo aparece. Em tela ultrawide sobram as laterais: plantas de dia e zumbis de noite. */
export function Stage({ children }: { children: ReactNode }) {
  const [left, width] = useSyncExternalStore(onResize, readStage).split(' ').map(Number);
  const pattern = (name: string) =>
    ({ '--pattern': `url("${assetUrl(`sides/${name}.webp`)}")` }) as CSSProperties;
  return (
    <>
      {left > 0 && (
        <>
          <div className="side side--plants" style={{ ...pattern('plants'), width: left }} />
          <div
            className="side side--zombies"
            style={{ ...pattern('zombies'), left: left + width }}
          />
        </>
      )}
      {/* `--vw` faz o papel do `vw`, que mede a janela inteira */}
      <div className="stage" style={{ left, width, '--vw': `${width / 100}px` } as CSSProperties}>
        {children}
      </div>
    </>
  );
}
