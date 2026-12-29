import { Vector3 } from 'three';
import { dice } from '@/core/random';
import type { PlantActor } from '@/engine/actors/PlantActor';
import type { PlayingSound } from '@/engine/audio/AudioEngine';
import {
  AFTERMATH,
  createPokeScene,
  TOUCH_AT,
  type CatapultActor,
} from '@/engine/behaviours/poke/PokeScene';
import type { InteractionDefinition } from '@/engine/interactions/InteractionSystem';

const SOIL = ['#a5684a', '#8c5239'];

/**
 * As ervilhas são curiosas: espiam o que a catapulta vizinha segura, esticam o pescoço e
 * cutucam. A catapulta leva um susto e fica brava. Vale para qualquer par dessas famílias.
 *
 * Sons usados: `curious` na ervilha; `startled` e `angry` na catapulta.
 */
export const curiousPoke: InteractionDefinition<PlantActor> = {
  id: 'curious-poke',
  initiator: 'pea',
  partner: 'catapult',
  rest: [8, 13],

  begin(curious, partner) {
    const catapult = partner as CatapultActor;
    const { world } = curious;
    const scene = createPokeScene(curious, catapult);
    curious.reaction = { role: 'curious', scene };
    catapult.reaction = { role: 'startled', scene };
    let voice: PlayingSound | null = null;

    const script: { at: number; run: () => void }[] = [
      {
        at: 0.3 - TOUCH_AT,
        run() {
          voice = curious.say('curious', { tied: true });
          curious.speak('?', 1.1);
        },
      },
      {
        at: 0,
        run: () => void world.audio.play('interactions/touch', { pan: world.panOf(scene.aim()) }),
      },
      {
        at: 0.05,
        run() {
          voice = catapult.say('startled', { tied: true });
          catapult.speak('!', 0.9);
        },
      },
      { at: 0.5, run: () => landFromJump(catapult) },
      { at: 0.8, run: () => (voice = catapult.say('angry', { tied: true })) },
      { at: 1.5, run: () => huff(catapult) },
      { at: 1.88, run: () => huff(catapult) },
    ];

    return {
      update(dt) {
        const before = scene.time;
        scene.time += dt;
        for (const { at, run } of script) if (before < at && scene.time >= at) run();
        return scene.time < AFTERMATH;
      },
      stop() {
        if (scene.time < AFTERMATH) voice?.stop();
        curious.reaction = catapult.reaction = null;
      },
    };
  },
};

function landFromJump({ world, position: { x, z }, inWater }: PlantActor) {
  if (inWater) world.pool.ripple(x, z, 1.3);
  else if (!world.calm) {
    world.particles.burst(new Vector3(x, 0.06, z), {
      colors: SOIL,
      count: 8,
      speed: 1.2,
      lift: 1.5,
      size: 0.036,
    });
  }
}

/** Bufada de vapor pelos dois lados. */
function huff({ world, position: { x, z }, inWater }: PlantActor) {
  if (world.calm) return;
  const y = inWater ? 0.49 : 0.72;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      world.particles.puff(
        new Vector3(x + side * 0.27, y, z + 0.12),
        new Vector3(side * dice.range(0.7, 1.5), dice.range(0.25, 0.75), dice.range(-0.1, 0.3)),
        dice.range(0.34, 0.62),
        dice.range(0.022, 0.062),
      );
    }
  }
}
