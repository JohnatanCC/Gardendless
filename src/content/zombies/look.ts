import { MathUtils } from 'three';
import { loadDataImage, loadModel, loadPainting } from '@/engine/assets';
import type { BossLook } from '@/engine/battle/boss/BossRig';
import type { LookOf } from '@/engine/battle/fighter';
import type { ZombieLook } from '@/engine/battle/ZombieRig';
import type { ZombieBody } from '@/engine/battle/zombieBody';
import { getZombie } from '.';

/** Cabeçudo, de braços esticados e perna curta. É o corpo do zumbinho. */
const SMALL: ZombieBody = {
  size: 0.8,
  yaw: MathUtils.degToRad(-55),
  leg: 0.154,
  stride: 0.52,
  sway: 1,
  recoil: 1,
  grab: 0.22,
  chew: 0.1,
  kneel: 0.141,
  lying: 0.157,
  shadow: 0.33,
  deaths: ['knees', 'back'],
  loose: {
    head: { center: [-0.039, 0.22, 0.126], rest: 0.283 },
    arm: { center: [-0.063, -0.047, 0.173], rest: 0.063 },
  },
  hat: { position: [-0.024, 0.079, 0.094], scale: 0.786 },
  halo: [-0.039, 0.644, 0.079],
};

/** Alto, de gravata e braços caídos. É o corpo do zumbi-básico e dos que só mudam o que carregam. */
const BASIC: ZombieBody = {
  yaw: MathUtils.degToRad(-62),
  leg: 0.33,
  stride: 0.4,
  sway: 1,
  recoil: 1,
  grab: 0.72,
  chew: 0.16,
  kneel: 0.25,
  lying: 0.1,
  shadow: 0.34,
  deaths: ['knees', 'back'],
  loose: {
    head: { center: [-0.01, 0.17, -0.02], rest: 0.2 },
    arm: { center: [0.01, -0.13, 0.03], rest: 0.05 },
  },
  grip: [-0.115, -0.29, 0.07],
  door: [-0.02, 0.01, 0.5],
  hat: { position: [-0.01, -0.03, -0.03], scale: 0.8 },
  halo: [0, 0.5, -0.02],
};

/** Corre com a vara atrás da cabeça. */
const VAULTER: ZombieBody = {
  yaw: MathUtils.degToRad(-85),
  leg: 0.35,
  stride: 0.5,
  sway: 0.7,
  recoil: 0.8,
  grab: 0.5,
  chew: 0.12,
  kneel: 0.2,
  lying: 0.2,
  shadow: 0.4,
  deaths: ['knees', 'back'],
  loose: {
    head: { center: [0.056, 0.168, 0.096], rest: 0.3 },
    arm: { center: [-0.03, -0.17, -0.2], rest: 0.08 },
  },
  pole: {
    center: [0, 0, 0.02],
    height: 1.15,
    front: 1.25,
    back: 1.2,
    turn: MathUtils.degToRad(18),
  },
  hat: { position: [0.05, 0.1, 0.1], scale: 0.8 },
  halo: [0.05, 0.62, 0.1],
};

/** Pesado: passo lento, quase não sente os golpes e cai inteiro. */
const GIANT: ZombieBody = {
  yaw: MathUtils.degToRad(-55),
  leg: 0.41,
  stride: 0.3,
  sway: 0.7,
  recoil: 0.3,
  grab: 0,
  chew: 0,
  kneel: 0.3,
  lying: 0.38,
  shadow: 0.78,
  deaths: ['back'],
  back: { seat: [-0.08, 0.5, -0.6], palm: [0.06, -0.52, 0.08] },
  hat: { position: [0, 0.2, 0.2], scale: 1 },
  halo: [0, 0.6, 0.25],
};

/** Anda curvado, com a corda do balão ainda na barriga. A inclinação é do modelo. */
const BALLOON: ZombieBody = {
  yaw: MathUtils.degToRad(-85),
  leg: 0.46,
  stride: 0.34,
  sway: 0.8,
  recoil: 0.8,
  grab: 0.5,
  chew: 0.14,
  kneel: 0.2,
  lying: 0.2,
  shadow: 0.42,
  deaths: ['knees', 'back'],
  loose: {
    head: { center: [-0.05, 0.05, 0.24], rest: 0.27 },
    arm: { center: [0.08, -0.2, 0.06], rest: 0.09 },
  },
  flight: { height: 0.3, balloon: [-0.16, 1.46, 0.07], radius: 0.5, upright: 0.5 },
  hat: { position: [-0.05, 0.1, 0.2], scale: 0.8 },
  halo: [-0.05, 0.62, 0.24],
};

const LOOKS = {
  basic: { folder: 'battle/zombie', body: BASIC },
  small: { folder: 'battle/small', body: SMALL },
  vaulter: { folder: 'battle/vaulter', body: VAULTER },
  balloon: { folder: 'battle/balloon', body: BALLOON },
  giant: { folder: 'battle/giant', body: GIANT },
} as const;
type LookName = keyof typeof LOOKS;

/** Quem não usa o corpo do zumbi-básico. */
const LOOK_NAMES: Record<string, LookName | undefined> = {
  zumbinho: 'small',
  'zumbi-saltador': 'vaulter',
  gigante: 'giant',
  'zumbi-do-balao': 'balloon',
};
const nameOf = (zombieId: string): LookName => LOOK_NAMES[zombieId] ?? 'basic';

type Files = Promise<Omit<ZombieLook, 'body'>>;
/** Por pasta: tamanhos diferentes do mesmo corpo dividem os arquivos. */
const loading = new Map<string, Files>();

function loadFiles(folder: string): Files {
  const files =
    loading.get(folder) ??
    Promise.all([loadModel(`${folder}/model.glb`), loadPainting(`${folder}/body.jpg`)]).then(
      ([model, painting]) => ({ model, painting }),
    );
  loading.set(folder, files);
  // se a internet falhar, a próxima batalha tenta de novo
  files.catch(() => loading.delete(folder));
  return files;
}

async function loadLook(name: LookName): Promise<ZombieLook> {
  const { folder, body } = LOOKS[name];
  return { ...(await loadFiles(folder)), body };
}

const BOSS_FOLDER = 'battle/boss';
let bossLook: Promise<BossLook> | null = null;

/** O chefão vem em duas peças, o corpo e a concha, com as rachaduras à parte. */
function loadBoss(): Promise<BossLook> {
  bossLook ??= Promise.all([
    loadModel(`${BOSS_FOLDER}/corpo/model.glb`),
    loadPainting(`${BOSS_FOLDER}/corpo/body.jpg`),
    loadModel(`${BOSS_FOLDER}/concha/model.glb`),
    loadPainting(`${BOSS_FOLDER}/concha/body.jpg`),
    loadDataImage(`${BOSS_FOLDER}/concha/cracks.jpg`),
  ]).then(([model, painting, shell, shellPainting, cracks]) => ({
    body: { shadow: 1.45 },
    model,
    painting,
    shell: { model: shell, painting: shellPainting, cracks },
  }));
  bossLook.catch(() => (bossLook = null));
  return bossLook;
}

/** Baixa só os corpos dos zumbis pedidos, e os de quem eles levam nas costas, cada um uma vez. */
export async function loadZombieLooks(zombieIds: readonly string[]): Promise<LookOf> {
  const riders = zombieIds.flatMap((id) => getZombie(id).rider?.zombie ?? []);
  const isBoss = (id: string) => !!getZombie(id).boss;
  const walkers = [...zombieIds, ...riders].filter((id) => !isBoss(id));
  const names = [...new Set(walkers.map(nameOf))];
  const [boss, ...looks] = await Promise.all([
    zombieIds.some(isBoss) ? loadBoss() : null,
    ...names.map(loadLook),
  ]);
  const byName = new Map(names.map((name, i) => [name, looks[i]]));
  const walkerLook = (zombieId: string): ZombieLook => {
    const look = byName.get(nameOf(zombieId));
    if (!look) throw new Error(`O corpo do zumbi "${zombieId}" não foi carregado.`);
    const { rider } = getZombie(zombieId);
    if (!rider) return look;
    return { ...look, rider: { stats: getZombie(rider.zombie), look: walkerLook(rider.zombie) } };
  };
  return (zombieId) => (boss && isBoss(zombieId) ? boss : walkerLook(zombieId));
}
