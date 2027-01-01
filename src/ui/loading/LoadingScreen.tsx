import type { CSSProperties } from 'react';
import { assetUrl } from '@/engine/assets';
import { useBoot } from '@/state/bootStore';
import { useTravel } from '@/state/travel';
import './loading.css';

/** Da esquerda para a direita. As plantas defendem a metade esquerda, e os zumbis chegam pela direita. */
/** Tamanho de cada um, em relação às plantas. O balão aparece na foto do zumbi dele. */
const SIZES: Record<string, number> = {
  'zumbi-basico': 1.3,
  'zumbi-do-balao': 1.6,
  'zumbi-de-vaso': 1.45,
  'zumbi-porta': 1.3,
  'zumbi-de-balde': 1.4,
  gigante: 2.5,
};
const CROWD = [
  ...['girassol', 'dispara-ervilha', 'repolho-pulta', 'carnivora', 'cacto', 'noz'],
  ...['zumbi-basico', 'zumbi-do-balao', 'zumbi-de-vaso', 'zumbi-porta', 'zumbi-de-balde'],
];
/** Onde a grama precisa chegar para cada um sair da terra, de 0 a 1. */
const spotOf = (i: number) => (i + 0.6) / (CROWD.length + 2.4);
const pictureOf = (id: string) => assetUrl(`loading/${id}.webp`);

/**
 * A primeira tela do jogo: a grama cresce com o carregamento, e quem ela alcança sai da terra. O gigante
 * só vem com tudo pronto. São imagens leves, porque os modelos 3D ainda estão chegando.
 */
export function LoadingScreen() {
  const { stage, progress } = useBoot();
  const phase = useTravel((state) => state.phase);
  // só a cortina da abertura não tem legenda
  const isOpening = useTravel((state) => !state.label && state.phase !== 'open');
  if (!isOpening) return null;
  const isFull = progress >= 1;
  return (
    <div className={`loading ${phase === 'revealing' ? 'loading--leaving' : ''}`}>
      <p className="loading__title">Gardendless</p>
      {stage === 'failed' ? (
        <div className="loading__failed" role="alert">
          <p>Nem tudo carregou. Confira a internet e tente de novo.</p>
          <button type="button" onClick={() => location.reload()}>
            Tentar de novo
          </button>
        </div>
      ) : (
        <p className="loading__label" aria-live="polite">
          {isFull ? 'Lá vem ele!' : stage === 'warming' ? 'Acordando os zumbis…' : 'Regando…'}
        </p>
      )}
      <div
        className="loading__lawn"
        role="progressbar"
        aria-label="Carregando o jogo"
        aria-valuenow={Math.round(progress * 100)}
        style={{ '--progress': progress } as CSSProperties}
      >
        <div className="loading__crowd">
          {CROWD.map((id, i) => (
            <img
              key={id}
              src={pictureOf(id)}
              alt=""
              className={progress >= spotOf(i) ? 'is-up' : ''}
              style={{ '--at': spotOf(i), '--size': SIZES[id] } as CSSProperties}
            />
          ))}
          <img
            src={pictureOf('gigante')}
            alt=""
            className={`loading__giant ${isFull ? 'is-up' : ''}`}
            style={{ '--at': 0.94, '--size': SIZES.gigante } as CSSProperties}
          />
        </div>
        <div className="loading__blades">
          <div />
        </div>
        <div className="loading__bar">
          <div className="loading__grass" />
        </div>
      </div>
    </div>
  );
}
