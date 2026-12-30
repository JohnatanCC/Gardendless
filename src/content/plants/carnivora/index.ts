import type { PlantSpecies } from '@/engine/actors/species';
import { loadModel, loadPainting } from '@/engine/assets';
import { plantToon } from '@/engine/render/toon';
import { soundsIn } from '../sounds';
import { CarnivoraActor } from './CarnivoraActor';

const FOLDER = 'plants/carnivora';
const sound = soundsIn(`${FOLDER}/sounds`);

export const carnivora: PlantSpecies = {
  id: 'carnivora',
  name: 'Carnívora',
  traits: [],
  habitat: { favorite: 'land', lives: ['land'] },
  attackLabel: 'Morder',
  refusal: 'Aí não! Vou me afogar!',
  battle: {
    cost: 150,
    recharge: 7.5,
    health: 300,
    attack: { kind: 'swallow', reach: 1.15, windup: 0.54, digest: 40, rest: 2 },
  },

  card: {
    colors: ['#ffb36b', '#c2473f'],
    portrait: { yaw: 0.75, camera: [0.1, 0.95, 3.1], lookAt: [0.09, 0.66, 0], time: 0.8 },
  },
  closeUp: ({ tall }) =>
    tall
      ? { position: [1, 1.3, 4.7], target: [0.15, 0.62, 0] }
      : { position: [1, 1.15, 3.9], target: [0.45, 0.6, 0] },

  sounds: {
    windup: sound('windup', 2, 0.3),
    bite: sound('bite', 3, 0.5),
    chew: sound('chew', 4, 0.24),
    swallow: sound('swallow', 2, 0.3),
    happy: sound('happy', 2, 0.4),
    hurt: sound('hurt', 2, 0.42),
    refuse: sound('refuse', 2, 0.34),
    planted: sound('planted', 2, 0.39),
  },

  async load() {
    const [model, painting] = await Promise.all([
      loadModel(`${FOLDER}/model.glb`),
      loadPainting(`${FOLDER}/body.jpg`),
    ]);
    const material = plantToon({ map: painting });
    return (world, id) => new CarnivoraActor(world, carnivora, id, { model, material });
  },
};
