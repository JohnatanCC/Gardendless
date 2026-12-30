import { useId, type PointerEvent, type ReactNode } from 'react';
import { TAU } from '@/core/math';
import { createRandom, seedFrom } from '@/core/random';
import { PlaqueDefs } from './art/Plaque';
import { plaquePath } from './art/plaquePath';
import { HUD_INK } from './art/theme';

const SIZE = 112;
/** Janela do retrato, com o canto de baixo cortado como um cartão de semente. */
const WINDOW = 'M14 14H98V74L74 98H14Z';
const EMPTY_COLORS = ['#c9b893', '#a08d68'] as const;
const TILT = { x: 22, y: 26 };

interface Props {
  name: string;
  /** Número da tecla de atalho. Sem ele, é um espaço vago. */
  number?: number;
  colors?: readonly [string, string];
  portrait?: string;
  selected?: boolean;
  /** Apagada, porque falta sol. */
  dimmed?: boolean;
  /** Preço e recarga, na batalha. */
  children?: ReactNode;
  onSelect?: () => void;
  onHover: (card: HTMLElement | null, isTouch: boolean) => void;
}

/** Moldura de uma planta: o retrato 3D dela em um cartão que inclina com o mouse. */
export function PlantCard(props: Props) {
  const { name, number, colors, portrait, selected, dimmed, children, onSelect, onHover } = props;
  const isEmpty = number === undefined;

  const tilt = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== 'mouse' || isEmpty) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = 0.5 - (event.clientY - box.top) / box.height;
    event.currentTarget.style.setProperty('--tilt-y', `${x * TILT.y}deg`);
    event.currentTarget.style.setProperty('--tilt-x', `${y * TILT.x}deg`);
  };
  const leave = (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.style.removeProperty('--tilt-x');
    event.currentTarget.style.removeProperty('--tilt-y');
    if (event.pointerType === 'mouse') onHover(null, false);
  };

  return (
    <button
      type="button"
      className={`plant-card ${isEmpty ? 'plant-card--empty' : ''} ${dimmed ? 'plant-card--dimmed' : ''}`}
      aria-pressed={!!selected}
      aria-disabled={isEmpty || undefined}
      aria-label={isEmpty ? 'Espaço para a próxima planta' : `Escolher ${name}`}
      onClick={onSelect}
      onPointerMove={tilt}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(e.currentTarget, false)}
      onPointerLeave={leave}
      onPointerUp={(e) => e.pointerType !== 'mouse' && onHover(e.currentTarget, true)}
      onFocus={(e) => e.currentTarget.matches(':focus-visible') && onHover(e.currentTarget, false)}
      onBlur={() => onHover(null, false)}
    >
      <span className="plant-card__body">
        <CardBack colors={colors ?? EMPTY_COLORS} seed={seedFrom(name)} />
        {isEmpty && <span className="plant-card__question">?</span>}
        {portrait && (
          <img className="plant-card__portrait" src={portrait} alt="" draggable={false} />
        )}
        <svg className="plant-card__frame" viewBox={`0 0 ${SIZE} ${SIZE + 9}`} aria-hidden="true">
          <path d="M74 98L98 74V98Z" fill="#f3dba6" />
          <path d="M74 98L98 74" stroke="#7a4a22" strokeWidth="2.6" />
          <path
            d="M8 9H60"
            stroke="#fff"
            strokeOpacity=".8"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          {number !== undefined && (
            <text x="92.5" y="97" textAnchor="middle">
              {number}
            </text>
          )}
        </svg>
        {children}
      </span>
    </button>
  );
}

function CardBack({ colors, seed }: { colors: readonly [string, string]; seed: number }) {
  const id = useId();
  const outline = plaquePath(SIZE, SIZE, createRandom(seed), { corner: 5, crooked: 5, margin: 3 });
  const ray = (angle: number) => `${56 + 140 * Math.cos(angle)} ${62 + 140 * Math.sin(angle)}`;
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE + 9}`} aria-hidden="true">
      <PlaqueDefs id={id} path={WINDOW} top={colors[0]} bottom={colors[1]}>
        <linearGradient id={`${id}-paper`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3d0" />
          <stop offset="1" stopColor="#e8c987" />
        </linearGradient>
      </PlaqueDefs>
      <g stroke={HUD_INK} strokeWidth="3" strokeLinejoin="round">
        <path d={outline} transform="translate(0 7)" fill="#8a5a2c" />
        <path d={outline} fill={`url(#${id}-paper)`} />
      </g>
      <path d={WINDOW} fill={`url(#${id}-fill)`} />
      <g clipPath={`url(#${id}-clip)`} fill="#fff" opacity=".13">
        {Array.from({ length: 7 }, (_, i) => {
          const angle = (i / 7) * TAU;
          return <path key={i} d={`M56 62L${ray(angle)}L${ray(angle + 0.36)}Z`} />;
        })}
      </g>
      <path d={WINDOW} fill="none" stroke="#7a4a22" strokeWidth="2.6" />
      <path d="M15.5 97V15.5H97" fill="none" stroke="#000" strokeOpacity=".28" strokeWidth="4" />
    </svg>
  );
}
