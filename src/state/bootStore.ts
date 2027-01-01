import { create } from 'zustand';
import { BATTLE_SOUNDS } from '@/content/battle/sounds';
import { INTERACTION_SOUNDS } from '@/content/interactions';
import { loadSpecies, PLANTS } from '@/content/plants';
import { ZOMBIES } from '@/content/zombies';
import { loadZombieLooks } from '@/content/zombies/look';
import type { AudioEngine } from '@/engine/audio/AudioEngine';

/** Parte da barra que fica para preparar na placa de vídeo o que já baixou. */
const WARM_SHARE = 0.25;

interface BootState {
  /** `warming` é tudo baixado, sendo preparado na placa de vídeo. */
  stage: 'loading' | 'failed' | 'warming' | 'ready';
  /** De 0 a 1. */
  progress: number;
  load(audio: AudioEngine): Promise<void>;
  /** Quanto do preparo já foi, de 0 a 1. */
  warm(share: number): void;
}

/** O carregamento da abertura: o que aparece no jogo fica pronto antes de o menu abrir. */
export const useBoot = create<BootState>()((set) => ({
  stage: 'loading',
  progress: 0,

  async load(audio) {
    set({ stage: 'loading', progress: 0 });
    const models = [
      ...PLANTS.map(({ id }) => loadSpecies(id)),
      ...ZOMBIES.map(({ id }) => loadZombieLooks([id])),
    ];
    // um som que falta não impede de jogar, e o motor de som já avisa no console
    const extras = [
      audio.load('battle', BATTLE_SOUNDS),
      audio.load('interactions', INTERACTION_SOUNDS),
      ...PLANTS.map(({ id, sounds }) => audio.load(id, sounds)),
      document.fonts.load('40px "Lilita One"').catch(() => undefined),
    ];
    const everything: Promise<unknown>[] = [...models, ...extras];
    let done = 0;
    everything.forEach((item) => {
      const tick = () => set({ progress: (++done / everything.length) * (1 - WARM_SHARE) });
      item.then(tick, tick);
    });
    const [results] = await Promise.all([Promise.allSettled(models), Promise.allSettled(extras)]);
    const failed = results.filter(({ status }) => status === 'rejected');
    if (failed.length) console.error('Nem tudo carregou:', failed);
    set({ stage: failed.length ? 'failed' : 'warming' });
  },
  warm(share) {
    set({ progress: 1 - WARM_SHARE * (1 - share), ...(share >= 1 && { stage: 'ready' }) });
  },
}));
