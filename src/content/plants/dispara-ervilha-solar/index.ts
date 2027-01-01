import type { PlantSpecies } from '@/engine/actors/species';
import { loadModel, loadPainting } from '@/engine/assets';
import { soundsIn } from '../sounds';
import { SHOT_SPEED } from './measurements';
import { SolarActor } from './SolarActor';

const FOLDER = 'plants/dispara-ervilha-solar';
const sound = soundsIn(`${FOLDER}/sounds`);

export const disparaErvilhaSolar: PlantSpecies = {
  id: 'dispara-ervilha-solar',
  name: 'Dispara-ervilha-solar',
  traits: ['pea'],
  habitat: { favorite: 'land', lives: ['land'] },
  about: 'Atira bolas de sol e ainda dá 25 de sol a cada 10 segundos.',
  attackLabel: 'Atirar',
  refusal: 'Eu não sei nadar!',
  battle: {
    cost: 125,
    recharge: 7.5,
    health: 300,
    attack: { kind: 'shot', damage: 40, every: 2.4, windup: 1.02, speed: SHOT_SPEED },
    sun: { amount: 25, every: 10 },
  },

  card: {
    colors: ['#7fdcf2', '#2a83c4'],
    portrait: { face: [0.06, 0.76, 0.1], size: 0.86, time: 0.42 },
  },
  closeUp: ({ tall }) =>
    tall
      ? { position: [1.3, 1.35, 4.3], target: [0.08, 0.74, 0] }
      : { position: [1.35, 1.15, 3.7], target: [0.35, 0.7, 0] },

  sounds: {
    charge: sound('charge', 2, 0.307),
    shoot: sound('shoot', 3, 0.478),
    burst: sound('burst', 3, 0.441),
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
    return (world, id) => new SolarActor(world, disparaErvilhaSolar, id, { model, painting });
  },
};
