import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../levels';
import { musicFor } from './music';

const track = (levelId: string, status: Parameters<typeof musicFor>[1] = 'playing') =>
  musicFor(levelId, status)?.file;

describe('música das fases', () => {
  it('cada fase toca a outra música do dia, em relação à fase anterior', () => {
    const tracks = LEVELS.map(({ id }) => track(id));
    expect(new Set(tracks).size).toBe(2);
    tracks.slice(1).forEach((file, i) => expect(file).not.toBe(tracks[i]));
  });

  it('a música não troca entre escolher as plantas e jogar, e repete até a fase acabar', () => {
    for (const { id } of LEVELS) expect(track(id, 'choosing')).toBe(track(id));
    expect(musicFor(LEVELS[0].id, 'playing')?.loop).toBe(true);
  });

  it('vencer toca a música da vitória uma vez só, e perder fica sem música', () => {
    const victory = musicFor(LEVELS[0].id, 'won');
    expect(victory?.file).toContain('victory');
    expect(victory?.loop).toBe(false);
    expect(musicFor(LEVELS[0].id, 'lost')).toBeNull();
  });

  it('os arquivos existem', () => {
    for (const status of ['playing', 'won'] as const) {
      for (const { id } of LEVELS) expect(existsSync(`public/${track(id, status)}`)).toBe(true);
    }
  });
});
