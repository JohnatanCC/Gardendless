import type { PlantSpecies } from '@/engine/actors/species';
import { loadModel, loadPainting } from '@/engine/assets';
import { PEA_SPEED } from '../PeaShot';
import { soundsIn } from '../sounds';
import { DuplaervilhaActor } from './DuplaervilhaActor';
import { FIRE_AT, GAP } from './measurements';

const FOLDER = 'plants/duplaervilha';
const sound = soundsIn(`${FOLDER}/sounds`);

export const duplaervilha: PlantSpecies = {
  id: 'duplaervilha',
  name: 'Duplaervilha',
  traits: ['pea'],
  habitat: { favorite: 'land', lives: ['land'] },
  about: 'Solta duas ervilhas por ataque, uma logo atrás da outra. Também não passa por portas.',
  attackLabel: 'Atirar duas',
  refusal: 'Água? Nem pensar!',
  battle: {
    cost: 200,
    recharge: 5,
    health: 300,
    attack: {
      kind: 'shot',
      damage: 30,
      every: 1.5,
      windup: FIRE_AT,
      speed: PEA_SPEED,
      volley: { shots: 2, gap: GAP },
    },
  },

  card: {
    colors: ['#ffb3a0', '#d9583f'],
    portrait: { face: [-0.06, 0.6, 0.17], size: 0.86, time: 0.3 },
  },
  closeUp: ({ tall }) =>
    tall
      ? { position: [0.9, 1.15, 3.9], target: [0.1, 0.52, 0] }
      : { position: [0.9, 1.05, 3.1], target: [0.3, 0.5, 0] },

  sounds: {
    shoot: sound('shoot', 4, 0.3),
    hit: sound('hit', 3, 0.26),
    happy: sound('happy', 2, 0.193),
    hurt: sound('hurt', 2, 0.304),
    refuse: sound('refuse', 2, 0.257),
    planted: sound('planted', 2, 0.294),
    curious: sound('curious', 2, 0.19),
  },

  async load() {
    const [model, painting] = await Promise.all([
      loadModel(`${FOLDER}/model.glb`),
      loadPainting(`${FOLDER}/body.jpg`),
    ]);
    return (world, id) => new DuplaervilhaActor(world, duplaervilha, id, { model, painting });
  },
};
