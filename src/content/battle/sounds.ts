import type { SoundBank } from '@/engine/audio/AudioEngine';
import { soundsIn } from '../plants/sounds';

const sound = soundsIn('battle/sounds');

/** Sons da batalha que não são de uma planta. */
export const BATTLE_SOUNDS: SoundBank = {
  groan: sound('groan', 3, 0.26),
  dig: sound('dig', 2, 0.68),
  bite: sound('bite', 3, 0.21),
  fall: sound('fall', 2, 0.4),
  pot: sound('pot', 2, 0.32),
  bucket: sound('bucket', 2, 0.3),
  door: sound('door', 2, 0.28),
  vault: sound('vault', 2, 0.37),
  pop: sound('pop', 2, 0.32),
  soul: sound('soul', 1, 0.28),
  dent: sound('dent', 2, 0.3),
  burst: sound('burst', 2, 0.44),
  smash: sound('smash', 2, 0.74),
  mower: sound('mower', 1, 0.48),
  sun: sound('sun', 2, 0.17),
  deny: sound('deny', 1, 0.44),
  wave: sound('wave', 1, 0.71),
  owl: sound('owl', 2, 0.18),
  lose: sound('lose', 1, 0.35),
  ready: sound('ready', 1, 0.24),
  go: sound('go', 1, 0.22),
  gulp: sound('gulp', 2, 0.27),
  lift: sound('lift', 2, 0.28),
  crack: sound('crack', 2, 0.28),
};
