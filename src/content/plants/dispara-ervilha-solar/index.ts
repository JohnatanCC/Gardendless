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
  attackLabel: 'Atirar',
  refusal: 'Eu não sei nadar!',
  battle: {
    cost: 125,
    recharge: 7.5,
    health: 300,
    attack: { kind: 'shot', damage: 40, every: 2.4, windup: 1.02, speed: SHOT_SPEED },
    sun: { amount: 50, every: 6 },
  },

  card: {
    colors: ['#7fdcf2', '#2a83c4'],
    portrait: { yaw: 0.4, camera: [0.35, 0.86, 2.16], lookAt: [0.015, 0.765, 0], time: 0.42 },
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
