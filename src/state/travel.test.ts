import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LEVELS, newcomerOf } from '@/content/levels';
import { useAlmanac } from './almanacStore';
import { useBattle } from './battleStore';
import { leaveLevel, openAlmanac, openScreen, playLevel } from './places';
import { useScreen } from './screenStore';
import { COVER, REVEAL, useTravel } from './travel';

const phase = () => useTravel.getState().phase;
/** Espera a cortina cobrir, avisa que o lugar está pronto e espera ela abrir. */
const finish = () => {
  vi.advanceTimersByTime(COVER);
  useTravel.getState().arrive();
  vi.advanceTimersByTime(REVEAL);
};

describe('ida de um lugar para outro', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useTravel.setState({ phase: 'open' });
    useScreen.setState({ screen: 'menu' });
  });
  afterEach(() => vi.useRealTimers());

  it('o lugar só troca com a tela coberta, e a cortina só abre quando ele fica pronto', () => {
    openScreen('garden');
    expect([phase(), useScreen.getState().screen]).toEqual(['covering', 'menu']);
    vi.advanceTimersByTime(COVER);
    expect([phase(), useScreen.getState().screen]).toEqual(['covered', 'garden']);
    vi.advanceTimersByTime(10_000);
    expect(phase()).toBe('covered');
    useTravel.getState().arrive();
    vi.advanceTimersByTime(REVEAL);
    expect(phase()).toBe('open');
  });

  it('um segundo clique no meio do caminho não conta', () => {
    openScreen('levels');
    openScreen('garden');
    finish();
    expect(useScreen.getState().screen).toBe('levels');
  });

  it('sair da fase volta para as lápides', () => {
    playLevel('jardim-1');
    finish();
    expect(useBattle.getState().battle?.level.id).toBe('jardim-1');
    leaveLevel();
    finish();
    expect(useBattle.getState().battle).toBeNull();
    expect(useScreen.getState().screen).toBe('levels');
  });

  it('fechar o almanaque volta para onde a pessoa estava', () => {
    openAlmanac('plants');
    finish();
    openAlmanac('plants');
    expect(phase()).toBe('open');
    openAlmanac(null);
    finish();
    expect(useAlmanac.getState().page).toBeNull();
    expect(useScreen.getState().screen).toBe('menu');
  });
});

it('cada lápide mostra quem estreia na fase', () => {
  expect(LEVELS.map(newcomerOf)).toEqual([
    ...['zumbi-basico', 'zumbinho', 'zumbi-de-vaso', 'zumbi-do-balao', 'gigante'],
    ...['zumbi-saltador', 'zumbi-de-balde', 'zumbi-porta', 'zumbi-bandeira', 'es-garg-ot'],
  ]);
});
