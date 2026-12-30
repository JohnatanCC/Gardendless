import type { SoundBank } from '@/engine/audio/AudioEngine';
import { soundsIn } from '../plants/sounds';

const sound = soundsIn('battle/sounds');

/** Sons da batalha que não são de uma planta. */
export const BATTLE_SOUNDS: SoundBank = {
  groan: sound('groan', 3, 0.24),
  bite: sound('bite', 3, 0.26),
  fall: sound('fall', 2, 0.38),
  pot: sound('pot', 2, 0.34),
  pop: sound('pop', 2, 0.32),
  soul: sound('soul', 1, 0.3),
  sun: sound('sun', 2, 0.22),
  deny: sound('deny', 1, 0.3),
  wave: sound('wave', 1, 0.4),
  win: sound('win', 1, 0.4),
  lose: sound('lose', 1, 0.4),
};
