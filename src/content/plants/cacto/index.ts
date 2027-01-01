import type { PlantSpecies } from '@/engine/actors/species';
import { loadModel, loadPainting } from '@/engine/assets';
import { soundsIn } from '../sounds';
import { CactoActor } from './CactoActor';
import { FIRE_AT } from './measurements';
import { THORN_SPEED } from './thorn';

const FOLDER = 'plants/cacto';
const sound = soundsIn(`${FOLDER}/sounds`);

export const cacto: PlantSpecies = {
  id: 'cacto',
  name: 'Cacto',
  traits: [],
  habitat: { favorite: 'land', lives: ['land'] },
  about:
    'O espinho atravessa até 3 zumbis e passa por portas. Só ele estoura balões, e se enterra quando um zumbi chega.',
  attackLabel: 'Atirar espinho',
  refusal: 'Água? Sou do deserto!',
  battle: {
    cost: 175,
    recharge: 7.5,
    health: 300,
    attack: {
      kind: 'shot',
      damage: 20,
      every: 1.5,
      windup: FIRE_AT,
      speed: THORN_SPEED,
      pierce: { targets: 3, loss: 1 },
      sky: true,
    },
    burrow: { reach: 0.75, damage: 15, every: 1, calm: 0.5 },
  },

  card: {
    colors: ['#ffd98a', '#d98a3a'],
    portrait: { face: [0, 0.85, 0.12], size: 0.88, time: 0.3 },
  },
  closeUp: ({ tall }) =>
    tall
      ? { position: [1, 1.4, 5.3], target: [0.05, 0.64, 0] }
      : { position: [1, 1.3, 4.5], target: [0.38, 0.62, 0] },

  sounds: {
    shoot: sound('shoot', 4, 0.28),
    hit: sound('hit', 3, 0.26),
    dig: sound('dig', 2, 0.34),
    rise: sound('rise', 2, 0.32),
    stab: sound('stab', 3, 0.26),
    happy: sound('happy', 2, 0.26),
    hurt: sound('hurt', 2, 0.3),
    refuse: sound('refuse', 2, 0.28),
    planted: sound('planted', 2, 0.32),
  },

  async load() {
    const [model, painting] = await Promise.all([
      loadModel(`${FOLDER}/model.glb`),
      loadPainting(`${FOLDER}/body.jpg`),
    ]);
    return (world, id) => new CactoActor(world, cacto, id, { model, painting });
  },
};
