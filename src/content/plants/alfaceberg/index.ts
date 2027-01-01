import type { PlantSpecies } from '@/engine/actors/species';
import { loadModel, loadPainting } from '@/engine/assets';
import { soundsIn } from '../sounds';
import { AlfacebergActor } from './AlfacebergActor';
import { BURST_AT } from './measurements';

const FOLDER = 'plants/alfaceberg';
const sound = soundsIn(`${FOLDER}/sounds`);

export const alfaceberg: PlantSpecies = {
  id: 'alfaceberg',
  name: 'Alfaceberg',
  traits: [],
  habitat: { favorite: 'land', lives: ['land'] },
  about:
    'Congela por 6 segundos todos os zumbis do quadrado. Depois, eles fazem tudo na metade da velocidade por 10 segundos.',
  attackLabel: 'Congelar',
  refusal: 'Na água eu viro gelo picado!',
  battle: {
    cost: 25,
    recharge: 20,
    health: 300,
    attack: {
      kind: 'freeze',
      windup: BURST_AT,
      reach: 0.75,
      hold: 6,
      chill: { pace: 0.5, time: 10 },
    },
  },

  card: {
    colors: ['#c8f6f4', '#2fa9b8'],
    portrait: { face: [0.02, 0.45, 0.1], size: 1.02, time: 0.2 },
  },
  closeUp: ({ tall }) =>
    tall
      ? { position: [0.7, 1.2, 3.9], target: [0, 0.42, 0] }
      : { position: [0.7, 1.05, 3.1], target: [0.2, 0.4, 0] },

  sounds: {
    shiver: sound('shiver', 2, 0.2),
    freeze: sound('freeze', 2, 0.3),
    happy: sound('happy', 2, 0.15),
    hurt: sound('hurt', 2, 0.22),
    refuse: sound('refuse', 2, 0.23),
    planted: sound('planted', 2, 0.33),
  },

  async load() {
    const [model, painting] = await Promise.all([
      loadModel(`${FOLDER}/model.glb`),
      loadPainting(`${FOLDER}/body.jpg`),
    ]);
    return (world, id) => new AlfacebergActor(world, alfaceberg, id, { model, painting });
  },
};
