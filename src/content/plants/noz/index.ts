import type { PlantSpecies } from '@/engine/actors/species';
import { loadDataImage, loadModel, loadPainting } from '@/engine/assets';
import { soundsIn } from '../sounds';
import { NozActor } from './NozActor';

const FOLDER = 'plants/noz';
const sound = soundsIn(`${FOLDER}/sounds`);

export const noz: PlantSpecies = {
  id: 'noz',
  name: 'Noz',
  traits: [],
  habitat: { favorite: 'land', lives: ['land'] },
  about: 'Não ataca: segura os zumbis na casca dura enquanto as outras atiram.',
  attackLabel: 'Ficar firme',
  refusal: 'Eu afundo feito pedra!',
  // não ataca: segura o zumbi enquanto as outras atiram
  battle: { cost: 50, recharge: 20, health: 4000 },

  card: {
    colors: ['#ffd98a', '#c9793a'],
    portrait: { face: [-0.05, 0.58, 0.14], size: 0.88, time: 0.2 },
  },
  closeUp: ({ tall }) =>
    tall
      ? { position: [0.8, 1.2, 4.1], target: [0.08, 0.5, 0] }
      : { position: [0.8, 1.1, 3.3], target: [0.25, 0.48, 0] },

  sounds: {
    stomp: sound('stomp', 2, 0.3),
    crack: sound('crack', 2, 0.34),
    happy: sound('happy', 2, 0.24),
    hurt: sound('hurt', 2, 0.28),
    refuse: sound('refuse', 2, 0.26),
    planted: sound('planted', 2, 0.3),
  },

  async load() {
    const [model, painting, cracks] = await Promise.all([
      loadModel(`${FOLDER}/model.glb`),
      loadPainting(`${FOLDER}/body.jpg`),
      loadDataImage(`${FOLDER}/cracks.jpg`),
    ]);
    return (world, id) => new NozActor(world, noz, id, { model, painting, cracks });
  },
};
