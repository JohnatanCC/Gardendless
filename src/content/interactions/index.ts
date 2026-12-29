import type { PlantActor } from '@/engine/actors/PlantActor';
import type { SoundBank } from '@/engine/audio/AudioEngine';
import type { InteractionDefinition } from '@/engine/interactions/InteractionSystem';
import { curiousPoke } from './curiousPoke';

/** Todas as interações entre vizinhas. */
export const INTERACTIONS: readonly InteractionDefinition<PlantActor>[] = [curiousPoke];

/** Sons que não são de uma planta só. */
export const INTERACTION_SOUNDS: SoundBank = {
  touch: {
    files: ['interactions/curious-poke/touch-1.wav', 'interactions/curious-poke/touch-2.wav'],
    volume: 0.438,
  },
};
