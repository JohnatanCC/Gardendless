import type { PlantSpecies } from '@/engine/actors/species';
import { loadModel, loadPainting } from '@/engine/assets';
import { soundsIn } from '../sounds';
import { BatataActor } from './BatataActor';
import { BOOM_AT } from './measurements';

const FOLDER = 'plants/batata-mina';
const sound = soundsIn(`${FOLDER}/sounds`);

export const batataMina: PlantSpecies = {
  id: 'batata-mina',
  name: 'Batata-mina',
  traits: [],
  habitat: { favorite: 'land', lives: ['land'] },
  about:
    'Leva 14 segundos para armar, enterrada. Depois explode com o primeiro zumbi que chegar perto.',
  attackLabel: 'Explodir',
  refusal: 'Na água eu não explodo!',
  battle: {
    cost: 25,
    recharge: 25,
    health: 300,
    attack: { kind: 'mine', arming: 14, windup: BOOM_AT, reach: 0.75, damage: 1800 },
  },

  card: {
    colors: ['#ffe08a', '#c9772f'],
    portrait: { face: [0, 0.3, 0.1], size: 0.8, time: 0.2 },
  },
  closeUp: ({ tall }) =>
    tall
      ? { position: [0.7, 1.15, 3.9], target: [0, 0.38, 0] }
      : { position: [0.7, 1, 3.1], target: [0.2, 0.36, 0] },

  sounds: {
    press: sound('press', 2, 0.2),
    boom: sound('boom', 3, 0.54),
    armed: sound('armed', 2, 0.29),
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
    return (world, id) => new BatataActor(world, batataMina, id, { model, painting });
  },
};
