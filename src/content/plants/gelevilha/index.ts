import type { PlantSpecies } from '@/engine/actors/species';
import { loadModel, loadPainting } from '@/engine/assets';
import { PEA_SPEED } from '../PeaShot';
import { soundsIn } from '../sounds';
import { GelevilhaActor } from './GelevilhaActor';
import { FIRE_AT } from './measurements';

const FOLDER = 'plants/gelevilha';
const sound = soundsIn(`${FOLDER}/sounds`);

export const gelevilha: PlantSpecies = {
  id: 'gelevilha',
  name: 'Gelevilha',
  family: 'ice',
  traits: ['pea'],
  habitat: { favorite: 'land', lives: ['land'] },
  about:
    'Cospe bolas de gelo que deixam os zumbis lentos. Depois de nove, a seguinte sai carregada e congela quem ela acertar.',
  attackLabel: 'Gelar',
  refusal: 'Aí eu viro gelo!',
  battle: {
    cost: 175,
    recharge: 5,
    health: 300,
    attack: {
      kind: 'shot',
      damage: 20,
      every: 1.5,
      windup: FIRE_AT,
      speed: PEA_SPEED,
      chill: { pace: 0.5, time: 4 },
      // congela como a Alfaceberg
      charge: { after: 9, hold: 6, chill: { pace: 0.5, time: 10 } },
    },
  },

  card: {
    portrait: { face: [-0.06, 0.62, 0.17], size: 0.98, time: 0.3 },
  },
  closeUp: ({ tall }) =>
    tall
      ? { position: [0.9, 1.15, 3.9], target: [0.1, 0.55, 0] }
      : { position: [0.9, 1.05, 3.1], target: [0.3, 0.53, 0] },

  sounds: {
    shoot: sound('shoot', 3, 0.23),
    charge: sound('charge', 2, 0.18),
    hit: sound('hit', 3, 0.19),
    happy: sound('happy', 2, 0.17),
    hurt: sound('hurt', 2, 0.24),
    refuse: sound('refuse', 2, 0.22),
    planted: sound('planted', 2, 0.27),
    curious: sound('curious', 2, 0.2),
  },

  async load() {
    const [model, painting] = await Promise.all([
      loadModel(`${FOLDER}/model.glb`),
      loadPainting(`${FOLDER}/body.jpg`),
    ]);
    return (world, id) => new GelevilhaActor(world, gelevilha, id, { model, painting });
  },
};
