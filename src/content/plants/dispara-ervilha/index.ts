import type { PlantSpecies } from '@/engine/actors/species';
import { loadModel, loadPainting } from '@/engine/assets';
import { PEA_SPEED } from '../PeaShot';
import { soundsIn } from '../sounds';
import { ErvilhaActor } from './ErvilhaActor';
import { FIRE_AT } from './measurements';

const FOLDER = 'plants/dispara-ervilha';
const sound = soundsIn(`${FOLDER}/sounds`);

export const disparaErvilha: PlantSpecies = {
  id: 'dispara-ervilha',
  name: 'Dispara-ervilha',
  traits: ['pea'],
  habitat: { favorite: 'land', lives: ['land'] },
  about: 'Atira ervilhas em linha reta. É a atacante simples e barata, mas não passa por portas.',
  attackLabel: 'Atirar',
  refusal: 'Glub! Aí eu não respiro!',
  battle: {
    cost: 100,
    recharge: 5,
    health: 300,
    attack: { kind: 'shot', damage: 30, every: 1.5, windup: FIRE_AT, speed: PEA_SPEED },
  },

  card: {
    colors: ['#ffe08a', '#e2a23c'],
    portrait: { face: [-0.02, 0.62, 0.2], size: 0.86, time: 0.3 },
  },
  closeUp: ({ tall }) =>
    tall
      ? { position: [0.9, 1.15, 3.9], target: [0.1, 0.52, 0] }
      : { position: [0.9, 1.05, 3.1], target: [0.3, 0.5, 0] },

  sounds: {
    shoot: sound('shoot', 3, 0.3),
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
    return (world, id) => new ErvilhaActor(world, disparaErvilha, id, { model, painting });
  },
};
