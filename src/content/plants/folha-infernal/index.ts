import type { PlantSpecies } from '@/engine/actors/species';
import { loadModel, loadPainting } from '@/engine/assets';
import { soundsIn } from '../sounds';
import { FolhaActor } from './FolhaActor';
import { BURN_TIME, FIRE_AT, TORNADO_SPEED } from './measurements';

const FOLDER = 'plants/folha-infernal';
const sound = soundsIn(`${FOLDER}/sounds`);

export const folhaInfernal: PlantSpecies = {
  id: 'folha-infernal',
  name: 'Folha Infernal',
  family: 'fire',
  traits: [],
  habitat: { favorite: 'land', lives: ['land'] },
  about:
    'Abre as folhas e lança um tornado de fogo que atravessa todos da fileira e deixa o caminho em chamas por 3 segundos.',
  attackLabel: 'Lançar tornado',
  refusal: 'Água? Quer me apagar?!',
  battle: {
    cost: 225,
    recharge: 20,
    health: 300,
    attack: {
      kind: 'shot',
      damage: 60,
      every: 6,
      windup: FIRE_AT,
      speed: TORNADO_SPEED,
      pierce: { targets: Infinity, loss: 0 },
      tall: true,
      trail: { damage: 20, time: BURN_TIME },
    },
  },

  card: {
    portrait: { face: [0.095, 0.527, 0.1], size: 1.14, time: 0.4, yaw: 0.08 },
  },
  closeUp: ({ tall }) =>
    tall
      ? { position: [0.7, 1.45, 5], target: [-0.05, 0.55, 0] }
      : { position: [0.7, 1.35, 4.3], target: [0.1, 0.55, 0] },

  sounds: {
    open: sound('open', 2, 0.24),
    tornado: sound('tornado', 2, 0.25),
    burn: sound('burn', 2, 0.16),
    hit: sound('hit', 3, 0.16),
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
    return (world, id) => new FolhaActor(world, folhaInfernal, id, { model, painting });
  },
};
