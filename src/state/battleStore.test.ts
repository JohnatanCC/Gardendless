import { beforeEach, describe, expect, it } from 'vitest';
import { useBattle } from './battleStore';

const state = () => useBattle.getState();

describe('escolha das plantas', () => {
  beforeEach(() => state().leave());

  it('a fase espera a escolha, e recomeçar lembra das mesmas plantas', () => {
    state().start('jardim-1');
    expect(state().status).toBe('choosing');
    state().begin(['girassol', 'noz']);
    expect(state().status).toBe('playing');
    expect(state().battle!.cards).toEqual(['girassol', 'noz']);
    state().retry();
    expect(state().status).toBe('choosing');
    expect(state().hand).toEqual(['girassol', 'noz']);
  });

  it('a fase de esteira começa sem escolha', () => {
    state().start('jardim-10');
    expect(state().status).toBe('playing');
  });
});

describe('partida que não carregou', () => {
  beforeEach(() => state().leave());

  it('avisa, e tentar de novo começa uma partida limpa', () => {
    state().start('jardim-1');
    const { battle, run } = state();
    state().failLoading(battle!);
    expect(state().loadFailed).toBe(true);
    state().retry();
    expect(state().loadFailed).toBe(false);
    expect(state().battle).not.toBe(battle);
    expect(state().run).toBe(run + 1);
  });

  it('ignora a falha de uma partida que a pessoa já deixou', () => {
    state().start('jardim-1');
    const old = state().battle!;
    state().start('jardim-2');
    state().failLoading(old);
    expect(state().loadFailed).toBe(false);
    state().leave();
    state().failLoading(old);
    expect(state().loadFailed).toBe(false);
  });
});

describe('pá na mão', () => {
  beforeEach(() => state().start('jardim-10'));

  it('a mão segura uma carta ou a pá, nunca as duas', () => {
    state().pickCard('noz');
    state().toggleShovel();
    expect(state()).toMatchObject({ card: null, digging: true });
    state().pickCard('noz');
    expect(state()).toMatchObject({ card: 'noz', digging: false });
  });

  it('não sai do lugar antes de a fase começar', () => {
    state().start('jardim-1');
    state().toggleShovel();
    expect(state().digging).toBe(false);
  });
});
