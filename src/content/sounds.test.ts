import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Sound } from '@/engine/audio/AudioEngine';
import { loudness } from '../../tools/sounds/loudness';
import { BATTLE_SOUNDS } from './battle/sounds';
import { PLANTS } from './plants';

/** Altura com que o som chega ao ouvido, em decibéis. */
const heard = ({ files, volume }: Sound) =>
  Math.max(...files.map((file) => loudness(`public/${file}`))) + 20 * Math.log10(volume);

const plantSounds = PLANTS.flatMap(({ id, sounds }) =>
  Object.entries(sounds).map(([name, sound]) => ({ id, name, level: heard(sound) })),
);
const battleSounds = Object.entries(BATTLE_SOUNDS).map(([name, sound]) => ({
  id: 'battle',
  name,
  level: heard(sound),
}));

describe('volume dos sons', () => {
  it('nenhum estoura nem some; só a explosão da mina passa dos outros', () => {
    const odd = [...plantSounds, ...battleSounds].filter(
      ({ name, level }) => level < -35 || level > (name === 'boom' ? -20 : -24),
    );
    expect(odd).toEqual([]);
  });

  it('a mesma ação soa parecida em todas as plantas', () => {
    const names = [...new Set(plantSounds.map(({ name }) => name))];
    const uneven = names.filter((action) => {
      const levels = plantSounds.filter(({ name }) => name === action).map(({ level }) => level);
      return Math.max(...levels) - Math.min(...levels) > 4;
    });
    expect(uneven).toEqual([]);
  });

  it('a receita não define a mesma função duas vezes, senão um som sai com o barulho do outro', () => {
    const recipe = readFileSync('tools/sounds/synthesize.py', 'utf8');
    const names = [...recipe.matchAll(/^def (\w+)/gm)].map(([, name]) => name);
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
  });
});
