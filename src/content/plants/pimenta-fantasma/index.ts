import type { PlantSpecies } from '@/engine/actors/species';
import { loadModel, loadPainting } from '@/engine/assets';
import { soundsIn } from '../sounds';
import { BOOM_AT, FUSE } from './measurements';
import { PimentaActor } from './PimentaActor';

const FOLDER = 'plants/pimenta-fantasma';
const sound = soundsIn(`${FOLDER}/sounds`);

export const pimentaFantasma: PlantSpecies = {
  id: 'pimenta-fantasma',
  name: 'Pimenta-fantasma',
  traits: [],
  habitat: { favorite: 'land', lives: ['land'] },
  about:
    'Suga a vida dos zumbis até 2 quadrados à frente e explode quando enche. Se demorar, vai sumindo e explode com o que juntou.',
  attackLabel: 'Assombrar',
  refusal: 'Fantasma molhado não assusta ninguém!',
  battle: {
    cost: 75,
    recharge: 10,
    health: 300,
    attack: {
      kind: 'drain',
      // dois quadrados inteiros, contados da borda do dela
      reach: 2.5,
      damage: 15,
      every: 0.5,
      capacity: 300,
      patience: 8,
      fuse: FUSE,
      windup: BOOM_AT,
      blast: { damage: 900, reach: 1.5 },
    },
  },

  card: {
    colors: ['#e4f4ff', '#5b8fd0'],
    portrait: { face: [0.02, 0.68, 0.1], size: 1.12, time: 0.2 },
  },
  closeUp: ({ tall }) =>
    tall
      ? { position: [0.7, 1.35, 4.1], target: [0, 0.56, 0] }
      : { position: [0.7, 1.2, 3.3], target: [0.2, 0.54, 0] },

  sounds: {
    absorb: sound('absorb', 3, 0.16),
    fade: sound('fade', 2, 0.2),
    beat: sound('beat', 2, 0.34),
    gather: sound('gather', 2, 0.2),
    boom: sound('boom', 2, 0.32),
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
    return (world, id) => new PimentaActor(world, pimentaFantasma, id, { model, painting });
  },
};
