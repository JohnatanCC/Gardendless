import { useEffect, useRef } from 'react';
import { LEVELS, newcomerOf } from '@/content/levels';
import { getZombie } from '@/content/zombies';
import { spotOnScreen, type MenuSpot } from '@/engine/menu/spot';
import { useGame } from '@/state/gameStore';
import { openAlmanac, openScreen, playLevel } from '@/state/places';
import { useProgress } from '@/state/progressStore';
import { useScreen, type Screen } from '@/state/screenStore';
import { useWorld, useWorldEvent } from '@/state/worldContext';
import { WoodButton } from '../WoodButton';
import './menu.css';

/** Os botões do menu. O desenho deles é a cena 3D; aqui ficam o clique, o toque e o teclado. */
export function MenuHud({ screen }: { screen: Screen }) {
  return screen === 'levels' ? <LevelsHud /> : <GateHud />;
}

interface SpotAction {
  label: string;
  run(): void;
  pressed?: boolean;
}

function GateHud() {
  const { soundOn, toggleSound } = useGame();
  const actions: Record<string, SpotAction> = {
    play: { label: 'Jogar', run: () => openScreen('levels') },
    garden: { label: 'Jardim', run: () => openScreen('garden') },
    almanac: { label: 'Almanaque', run: () => openAlmanac('plants') },
    sound: { label: 'Som', run: toggleSound, pressed: soundOn },
  };
  return (
    <nav aria-label="Menu">
      <h1 className="menu-hidden">Gardendless</h1>
      <Spots actions={actions} />
    </nav>
  );
}

function LevelsHud() {
  const won = useProgress((state) => state.won);
  const hot = useScreen((state) => state.hot);
  const pointed = LEVELS.find(({ id }) => id === hot);
  // quem ainda não foi vencido continua sendo surpresa
  const describe = (level: (typeof LEVELS)[number]) =>
    won.includes(level.id) ? `${getZombie(newcomerOf(level)).name}, vencida` : '???';
  const actions = Object.fromEntries(
    LEVELS.map((level) => [
      level.id,
      { label: `${level.name}: ${describe(level)}`, run: () => playLevel(level.id) },
    ]),
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') openScreen('menu');
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  return (
    <nav aria-label="Fases">
      <header className="menu-top">
        <WoodButton
          small
          name="Voltar"
          theme="paper"
          icon="back"
          onClick={() => openScreen('menu')}
        >
          Voltar
        </WoodButton>
        <h1>Escolha a fase</h1>
      </header>
      <Spots actions={actions} />
      {pointed && (
        <p className="menu-label" aria-hidden="true">
          {pointed.name} · {describe(pointed)}
        </p>
      )}
    </nav>
  );
}

function Spots({ actions }: { actions: Record<string, SpotAction> }) {
  const spots = useScreen((state) => state.spots);
  return spots.map(
    (spot) => actions[spot.id] && <Spot key={spot.id} spot={spot} action={actions[spot.id]} />,
  );
}

/** Um botão invisível que acompanha a parte dele na cena. */
function Spot({ spot, action }: { spot: MenuSpot; action: SpotAction }) {
  const world = useWorld();
  const button = useRef<HTMLButtonElement>(null);
  const { setHot } = useScreen.getState();
  const cool = () => {
    if (useScreen.getState().hot === spot.id) setHot(null);
  };
  useWorldEvent('frame', () => {
    const { left, top, width, height } = spotOnScreen(spot, world);
    Object.assign(button.current!.style, {
      transform: `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`,
      width: `${width.toFixed(1)}px`,
      height: `${height.toFixed(1)}px`,
    });
  });
  return (
    <button
      type="button"
      ref={button}
      className="menu-spot"
      aria-label={action.label}
      aria-pressed={action.pressed}
      onPointerEnter={() => setHot(spot.id)}
      onPointerLeave={cool}
      onFocus={() => setHot(spot.id)}
      onBlur={cool}
      onClick={action.run}
    />
  );
}
