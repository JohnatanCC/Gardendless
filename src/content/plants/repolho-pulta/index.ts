import type { PlantSpecies } from '@/engine/actors/species';
import { loadModel, loadPainting } from '@/engine/assets';
import { soundsIn } from '../sounds';
import { THROW } from './measurements';
import { RepolhoActor } from './RepolhoActor';

const FOLDER = 'plants/repolho-pulta';
const sound = soundsIn(`${FOLDER}/sounds`);

export const repolhoPulta: PlantSpecies = {
  id: 'repolho-pulta',
  name: 'Repolho-pulta',
  family: 'launcher',
  traits: ['catapult'],
  habitat: { favorite: 'land', lives: ['land'] },
  about: 'Arremessa repolhos em arco, por cima de portas, e estoura balões. Custa pouco.',
  attackLabel: 'Arremessar',
  refusal: 'Aí dentro eu viro sopa!',
  battle: {
    cost: 100,
    recharge: 7.5,
    health: 300,
    attack: { kind: 'lob', damage: 55, every: 2.9, windup: THROW.release },
  },

  card: {
    portrait: { face: [-0.08, 0.39, 0.24], size: 0.76, time: 0.3 },
  },
  closeUp: ({ tall }) =>
    tall
      ? { position: [0.8, 1.35, 4.3], target: [0, 0.5, 0] }
      : { position: [0.8, 1.2, 3.5], target: [0.2, 0.48, 0] },

  sounds: {
    windup: sound('windup', 2, 0.22),
    throw: sound('throw', 3, 0.2),
    splat: sound('splat', 3, 0.34),
    plunk: sound('plunk', 2, 0.26),
    happy: sound('happy', 2, 0.22),
    hurt: sound('hurt', 2, 0.22),
    refuse: sound('refuse', 2, 0.19),
    planted: sound('planted', 2, 0.26),
    startled: sound('startled', 2, 0.24),
    angry: sound('angry', 2, 0.26),
  },

  async load() {
    const [model, painting] = await Promise.all([
      loadModel(`${FOLDER}/model.glb`),
      loadPainting(`${FOLDER}/body.jpg`),
    ]);
    return (world, id) => new RepolhoActor(world, repolhoPulta, id, { model, painting });
  },
};
