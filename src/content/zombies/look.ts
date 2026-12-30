import { loadModel, loadPainting } from '@/engine/assets';
import type { ZombieLook } from '@/engine/battle/ZombieRig';

const FOLDER = 'battle/zombie';
let loading: Promise<ZombieLook> | null = null;

/** O corpo que todos os zumbis usam. Só é baixado na primeira batalha. */
export function loadZombieLook(): Promise<ZombieLook> {
  loading ??= Promise.all([
    loadModel(`${FOLDER}/model.glb`),
    loadPainting(`${FOLDER}/body.jpg`),
  ]).then(([model, painting]) => ({ model, painting }));
  // se a internet falhar, a próxima batalha tenta de novo
  loading.catch(() => (loading = null));
  return loading;
}
