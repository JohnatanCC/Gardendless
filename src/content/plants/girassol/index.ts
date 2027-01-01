import type { PlantSpecies } from '@/engine/actors/species';
import { loadModel, loadPainting } from '@/engine/assets';
import { soundsIn } from '../sounds';
import { GirassolActor } from './GirassolActor';
import { SUN_AT } from './measurements';

const FOLDER = 'plants/girassol';
const sound = soundsIn(`${FOLDER}/sounds`);

export const girassol: PlantSpecies = {
  id: 'girassol',
  name: 'Girassol',
  traits: [],
  habitat: { favorite: 'land', lives: ['land'] },
  about: 'Não ataca: dá 25 de sol a cada 14 segundos. Comece por ele.',
  attackLabel: 'Dar sol',
  refusal: 'Água demais para mim!',
  battle: {
    cost: 50,
    recharge: 5,
    health: 300,
    sun: { amount: 25, every: 14, windup: SUN_AT },
  },

  card: {
    colors: ['#a6e07a', '#3f9a52'],
    portrait: { face: [0.01, 0.68, 0.1], size: 0.9, time: 0.2 },
  },
  closeUp: ({ tall }) =>
    tall
      ? { position: [0.8, 1.2, 4.1], target: [0.08, 0.58, 0] }
      : { position: [0.8, 1.1, 3.3], target: [0.25, 0.55, 0] },

  sounds: {
    shine: sound('shine', 3, 0.22),
    happy: sound('happy', 2, 0.18),
    hurt: sound('hurt', 2, 0.28),
    refuse: sound('refuse', 2, 0.22),
    planted: sound('planted', 2, 0.2),
  },

  async load() {
    const [model, painting] = await Promise.all([
      loadModel(`${FOLDER}/model.glb`),
      loadPainting(`${FOLDER}/body.jpg`),
    ]);
    return (world, id) => new GirassolActor(world, girassol, id, { model, painting });
  },
};
