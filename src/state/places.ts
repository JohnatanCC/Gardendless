import { useAlmanac, type AlmanacPage } from './almanacStore';
import { useBattle } from './battleStore';
import { useGame } from './gameStore';
import { useScreen, type Screen } from './screenStore';
import { useTravel } from './travel';

const LABELS: Record<Screen, string> = {
  menu: 'Voltando ao menu…',
  levels: 'Anoitecendo…',
  garden: 'Regando o jardim…',
};

function moveTo(screen: Screen) {
  useScreen.setState({ screen, hot: null });
  useGame.getState().setView('scene');
}

export function openScreen(screen: Screen) {
  useTravel.getState().travel({
    label: LABELS[screen],
    night: screen === 'levels',
    go: () => moveTo(screen),
  });
}

/** Leva a pessoa para o gramado da fase. */
export function playLevel(levelId: string) {
  useTravel.getState().travel({
    label: 'Preparando o gramado…',
    go() {
      useBattle.getState().start(levelId);
      useGame.getState().setView('battle');
    },
  });
}

/** Começa a mesma fase de novo. */
export function replayLevel() {
  const { battle } = useBattle.getState();
  if (battle) playLevel(battle.level.id);
}

/** Sai da fase, de volta para as lápides. */
export function leaveLevel() {
  useTravel.getState().travel({
    label: LABELS.levels,
    night: true,
    go() {
      useBattle.getState().leave();
      moveTo('levels');
    },
  });
}

/** Abre uma parte do almanaque, ou fecha, com `null`, e volta para onde a pessoa estava. */
export function openAlmanac(page: AlmanacPage | null) {
  if (useAlmanac.getState().page === page) return;
  useTravel.getState().travel({
    label: page === 'zombies' ? 'Anoitecendo…' : page ? 'Amanhecendo…' : 'Fechando o livro…',
    night: page === 'zombies',
    go: () => useAlmanac.getState().turnTo(page),
  });
}
