import { useEffect, useId, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { createRandom } from '@/core/random';
import { getSpecies } from '@/content/plants';
import { useGame } from '@/state/gameStore';
import { useGardenActions } from '@/state/useGardenActions';
import { PlaqueDefs } from './art/Plaque';
import { plaquePath } from './art/plaquePath';
import { HUD_INK } from './art/theme';
import { NameTag, type NameTagTarget } from './NameTag';
import { PlantCard } from './PlantCard';
import { useSize } from './useSize';

const TOUCH_TAG_TIME = 1500;
/** Largura até onde a tábua fica deitada, igual à de `hud.css`. */
const PHONE = 620;
/** Altura de um cartão com o espaço, e a que sobra para os botões e a borda da tábua. */
const CARD_HEIGHT = 127;
const OTHER_HEIGHT = 205;

/** Cartões por coluna: quantos couberem na altura da tela. No celular, são seis por fileira. */
const laneSize = () =>
  innerWidth <= PHONE ? 6 : Math.max(4, Math.floor((innerHeight - OTHER_HEIGHT) / CARD_HEIGHT));
const onResize = (update: () => void) => {
  addEventListener('resize', update);
  return () => removeEventListener('resize', update);
};

/** Tábua com uma moldura para cada planta do jardim. As teclas 1, 2, 3... também escolhem. */
export function PlantTray() {
  const plants = useGame((state) => state.plants);
  const selectedId = useGame((state) => state.selectedId);
  const portraits = useGame((state) => state.portraits);
  const { select } = useGardenActions();
  const lane = useSyncExternalStore(onResize, laneSize);
  const [board, size] = useSize<HTMLDivElement>();
  const [tag, setTag] = useState<NameTagTarget | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const plant = plants[Number(event.key) - 1];
      if (plant && !event.ctrlKey && !event.metaKey && !event.altKey) select(plant.id);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [plants, select]);

  // no toque não existe "tirar o mouse", então a plaquinha some sozinha
  useEffect(() => {
    if (!tag?.isTouch) return;
    const timer = setTimeout(() => setTag(null), TOUCH_TAG_TIME);
    return () => clearTimeout(timer);
  }, [tag]);

  const hover = (name: string) => (card: HTMLElement | null, isTouch: boolean) =>
    setTag(
      card && {
        name,
        isTouch,
        card: card.getBoundingClientRect(),
        tray: card.closest('.plant-tray')!.getBoundingClientRect(),
      },
    );

  return (
    <>
      <div
        className="plant-tray"
        role="group"
        aria-label="Escolher planta"
        style={{ '--lane': Math.min(lane, plants.length + 1) } as CSSProperties}
      >
        <div className="plant-tray__board" aria-hidden="true" ref={board}>
          <WoodBoard {...size} />
        </div>
        <div className="plant-tray__cards">
          {plants.map(({ id, speciesId }, i) => {
            const { name, card } = getSpecies(speciesId);
            return (
              <PlantCard
                key={id}
                name={name}
                number={i + 1}
                colors={card.colors}
                portrait={portraits[speciesId]}
                selected={id === selectedId}
                onSelect={() => select(id)}
                onHover={hover(name)}
              />
            );
          })}
          {/* o espaço vazio não abre uma fila só para ele, que cobriria o jardim */}
          {plants.length % lane > 0 && <PlantCard name="Em breve" onHover={hover('Em breve')} />}
        </div>
      </div>
      {tag && <NameTag {...tag} />}
    </>
  );
}

function WoodBoard({ width: w, height: h }: { width: number; height: number }) {
  const id = useId();
  if (!w || !h) return null;
  const random = createRandom(77);
  const path = plaquePath(w, h, random, { corner: 10, crooked: 7, margin: 3 });
  const planks = w > h ? 3 : 5;
  const bend = (amount: number) => random.range(-amount, amount).toFixed(1);
  const nails = [
    [13, 14],
    [w - 14, 14],
    [13, h - 14],
    [w - 14, h - 14],
  ];
  return (
    <svg viewBox={`0 0 ${w} ${h + 9}`} width={w} height={h + 9}>
      <PlaqueDefs id={id} path={path} top="#c27b4e" bottom="#91512f" diagonal />
      <g stroke={HUD_INK} strokeWidth="3.4" strokeLinejoin="round">
        <path d={path} transform="translate(0 7)" fill="#4f2816" />
        <path d={path} fill={`url(#${id}-fill)`} />
      </g>
      <g clipPath={`url(#${id}-clip)`} fill="none">
        {Array.from({ length: planks - 1 }, (_, i) => {
          const y = (h * (i + 1)) / planks;
          return (
            <g key={i}>
              <path
                d={`M0 ${y}q${w * 0.25} ${bend(9)} ${w * 0.5} ${bend(4)}t${w * 0.55} ${bend(6)}`}
                stroke="#6a3821"
                strokeOpacity=".55"
                strokeWidth="2.4"
              />
              <path
                d={`M${w * 0.1} ${y + 5}q${w * 0.2} ${bend(5)} ${w * 0.35} 0`}
                stroke="#e9a877"
                strokeOpacity=".5"
                strokeWidth="2"
              />
            </g>
          );
        })}
        <path
          d={`M9 9H${w * 0.5}`}
          stroke="#f3bb8b"
          strokeWidth="3"
          strokeLinecap="round"
          opacity=".8"
        />
      </g>
      {nails.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="4.2" fill="#b9b2a6" stroke={HUD_INK} strokeWidth="1.8" />
          <circle cx={x - 1.2} cy={y - 1.3} r="1.3" fill="#fff" />
        </g>
      ))}
    </svg>
  );
}
