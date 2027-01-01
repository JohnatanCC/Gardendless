import { useId, type CSSProperties } from 'react';
import { stage } from '@/core/stage';
import { clamp } from '@/core/math';
import { createRandom, seedFrom } from '@/core/random';
import { PlaqueDefs } from './art/Plaque';
import { plaquePath } from './art/plaquePath';
import { HUD_INK, THEMES } from './art/theme';
import { useSize } from './useSize';

export interface NameTagTarget {
  name: string;
  isTouch: boolean;
  card: DOMRect;
  tray: DOMRect;
}

const { paper } = THEMES;

/** Plaquinha de papel com o nome da planta, apontando para a moldura dela. */
export function NameTag({ name, card, tray }: NameTagTarget) {
  const id = useId();
  const [ref, { width: w, height: h }] = useSize<HTMLDivElement>();
  const isRow = tray.width > tray.height;

  // tábua deitada (celular): em cima dela, com a ponta para baixo; tábua em pé: ao lado
  const { left, width } = stage();
  const cardX = card.left - left + card.width / 2;
  const x = isRow
    ? clamp(cardX - w / 2, 8, width - w - 8)
    : Math.max(card.right, tray.right) - left + 16;
  const y = isRow ? tray.top - h - 20 : card.top + card.height / 2 - h / 2 - 4;
  const tipX = clamp(cardX - x, 18, w - 18);
  const tip = isRow
    ? `M${tipX - 9} ${h - 6}L${tipX} ${h + 9}L${tipX + 9} ${h - 6}`
    : `M6 ${h / 2 - 9}L-10 ${h / 2}L6 ${h / 2 + 9}`;

  const outline = w
    ? plaquePath(w, h, createRandom(seedFrom(name)), { corner: 8, crooked: 3.5, chips: false })
    : '';
  return (
    <div
      ref={ref}
      className="name-tag"
      aria-hidden="true"
      style={
        {
          translate: `${x}px ${y}px`,
          transformOrigin: isRow ? '50% 100%' : '0% 50%',
          visibility: w ? 'visible' : 'hidden',
        } as CSSProperties
      }
    >
      {outline && (
        <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h}>
          <PlaqueDefs id={id} path={outline} top={paper.top} bottom={paper.bottom} />
          <g stroke={HUD_INK} strokeWidth="3.2" strokeLinejoin="round">
            <g transform="translate(0 5)" fill={paper.side}>
              <path d={tip} />
              <path d={outline} />
            </g>
            <path d={tip} fill="#f4e2b6" />
            <path d={outline} fill={`url(#${id}-fill)`} />
          </g>
          <path d={tip} fill="#f4e2b6" />
          <g clipPath={`url(#${id}-clip)`}>
            <path
              d={`M0 0H${w}V${h * 0.42}Q${w * 0.5} ${h * 0.54} 0 ${h * 0.46}Z`}
              fill="#fff"
              opacity=".42"
            />
          </g>
        </svg>
      )}
      <span>{name}</span>
    </div>
  );
}
