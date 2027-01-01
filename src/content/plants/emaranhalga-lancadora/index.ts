import type { PlantSpecies } from '@/engine/actors/species';
import { loadDataImage, loadModel, loadPainting } from '@/engine/assets';
import { soundsIn } from '../sounds';
import { EmaranhalgaActor } from './EmaranhalgaActor';

const FOLDER = 'plants/emaranhalga-lancadora';
const sound = soundsIn(`${FOLDER}/sounds`);

export const emaranhalgaLancadora: PlantSpecies = {
  id: 'emaranhalga-lancadora',
  name: 'Emaranhapulta',
  traits: ['catapult'],
  habitat: { favorite: 'water', lives: ['land', 'water'] },
  about: 'Arremessa algas em arco, por cima de portas. É o arremesso mais forte.',
  attackLabel: 'Arremessar',
  battle: {
    cost: 175,
    recharge: 7.5,
    health: 300,
    attack: { kind: 'lob', damage: 80, every: 2.9, windup: 0.62 },
  },

  card: {
    colors: ['#38b3a4', '#0f6b6b'],
    portrait: {
      face: [0.04, 0.44, 0.15],
      size: 0.74,
      time: 0.3,
      bend: { braco1: [0, 0, 0.42] },
      follow: { bone: 'alga', to: 'concha' },
    },
  },
  closeUp({ inWater, tall }) {
    if (tall) {
      return inWater
        ? { position: [1.7, 2.7, 4.2], target: [0.12, 0.5, 0] }
        : { position: [2.1, 1.3, 4.2], target: [0.12, 0.78, 0] };
    }
    return inWater
      ? { position: [1.75, 2, 3.75], target: [0.25, 0.48, 0] }
      : { position: [2.05, 1.25, 3.95], target: [0.25, 0.74, 0] };
  },

  sounds: {
    windup: sound('windup', 2, 0.278),
    throw: sound('throw', 3, 0.425),
    splat: sound('splat', 3, 0.766),
    plunk: sound('plunk', 2, 0.499),
    happy: sound('happy', 2, 0.318),
    hurt: sound('hurt', 2, 0.381),
    planted: sound('planted', 2, 0.476),
    splash: sound('splash', 2, 0.446),
    startled: sound('startled', 2, 0.295),
    angry: sound('angry', 2, 0.344),
  },

  async load() {
    const [model, painting, eyeOutlines] = await Promise.all([
      loadModel(`${FOLDER}/model.glb`),
      loadPainting(`${FOLDER}/body.jpg`),
      loadDataImage(`${FOLDER}/eyes.png`),
    ]);
    return (world, id) =>
      new EmaranhalgaActor(world, emaranhalgaLancadora, id, { model, painting, eyeOutlines });
  },
};
