import { clamp } from '@/core/math';
import { dice } from '@/core/random';
import { assetUrl } from '../assets';
import { Crowd } from './Crowd';

/** Um som do jogo: volume e versões. Com mais de uma versão, ele nunca repete a mesma em seguida. */
export interface Sound {
  files: readonly string[];
  volume: number;
}
export type SoundBank = Readonly<Record<string, Sound>>;

/** Uma música, tocada do arquivo aos poucos em vez de carregada inteira. */
export interface Music {
  file: string;
  volume: number;
  loop: boolean;
}

export interface PlayOptions {
  /** De -1 (esquerda da tela) a 1 (direita). */
  pan?: number;
  /** Preso à animação: na câmera lenta, estica junto com ela. */
  tied?: boolean;
}

export interface PlayingSound {
  stop(): void;
}

interface Voice {
  source: AudioBufferSourceNode;
  baseRate: number;
  tied: boolean;
}

const MASTER_VOLUME = 0.5;
/** Quanto da música fica com o jogo pausado. */
const DUCKED = 0.35;
/** Segundos para uma música sumir quando outra entra. */
const MUSIC_FADE = 0.35;
const UNLOCK_EVENTS = ['pointerdown', 'pointerup', 'keydown', 'click'] as const;

export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private decoder: OfflineAudioContext | null = null;
  private enabled = true;
  private timeScale = 1;
  private readonly buffers = new Map<string, AudioBuffer[]>();
  /** Pedidos em andamento, para o mesmo som não baixar duas vezes. */
  private readonly loading = new Map<string, Promise<void>>();
  private readonly volumes = new Map<string, number>();
  private readonly lastVersion = new Map<string, number>();
  private readonly voices = new Set<Voice>();
  private readonly crowd = new Crowd();
  /** A música pedida. Ela só começa quando o navegador libera o som. */
  private music: Music | null = null;
  private track: { element: HTMLAudioElement; gain: GainNode } | null = null;
  private ducked = false;

  /** O navegador só libera som depois de um clique, toque ou tecla. */
  start() {
    const options = { capture: true, passive: true };
    UNLOCK_EVENTS.forEach((name) => addEventListener(name, this.unlock, options));
    document.addEventListener('visibilitychange', this.followTab);
    // quem acabou de clicar em "Jogar" já liberou o som
    if (navigator.userActivation?.hasBeenActive) this.unlock();
    return () => {
      UNLOCK_EVENTS.forEach((name) => removeEventListener(name, this.unlock, options));
      document.removeEventListener('visibilitychange', this.followTab);
      this.track?.element.pause();
      this.track = this.music = null;
      void this.context?.close().catch(() => undefined);
      this.context = this.master = null;
    };
  }

  /** Baixa e prepara um conjunto de sons. `scope` separa os nomes de cada planta. */
  async load(scope: string, bank: SoundBank) {
    await Promise.all(
      Object.entries(bank).map(([name, sound]) => {
        const key = `${scope}/${name}`;
        if (this.buffers.has(key)) return undefined;
        let request = this.loading.get(key);
        if (!request) {
          request = this.fetchSound(key, sound).finally(() => this.loading.delete(key));
          this.loading.set(key, request);
        }
        return request;
      }),
    );
  }

  private async fetchSound(key: string, sound: Sound) {
    this.volumes.set(key, sound.volume);
    // decodifica fora do contexto principal, que ainda pode estar bloqueado
    this.decoder ??= new OfflineAudioContext(1, 1, 44100);
    const { decoder } = this;
    try {
      const versions = await Promise.all(
        sound.files.map(async (file) => {
          const response = await fetch(assetUrl(file));
          if (!response.ok) throw new Error(`${response.status} em ${file}`);
          return decoder.decodeAudioData(await response.arrayBuffer());
        }),
      );
      this.buffers.set(key, versions);
    } catch (error) {
      // sem um som, o jogo continua
      console.warn(`Som "${key}" não carregou.`, error);
    }
  }

  /** Cala os sons em andamento, ao trocar de lugar. A música segue. */
  hush() {
    this.voices.forEach(({ source }) => source.stop());
    this.voices.clear();
  }

  play(key: string, { pan = 0, tied = false }: PlayOptions = {}): PlayingSound | null {
    const { context, master } = this;
    const versions = this.buffers.get(key);
    if (!context || !master || !versions?.length) return null;

    const space = this.crowd.admit(key, context.currentTime, versions[0].duration);
    if (!space) return null;

    let version = Math.floor(dice.next() * versions.length);
    if (version === this.lastVersion.get(key)) version = (version + 1) % versions.length;
    this.lastVersion.set(key, version);

    const source = context.createBufferSource();
    const gain = context.createGain();
    const panner = context.createStereoPanner();
    const voice: Voice = { source, tied, baseRate: tied ? 1 : dice.range(0.95, 1.05) };
    source.buffer = versions[version];
    source.playbackRate.value = this.rateOf(voice);
    gain.gain.value = (this.volumes.get(key) ?? 1) * space;
    panner.pan.value = clamp(pan, -1, 1) * 0.7;
    source.connect(gain).connect(panner).connect(master);
    source.onended = () => this.voices.delete(voice);
    this.voices.add(voice);
    source.start();

    return {
      stop: () => {
        const now = context.currentTime;
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.05);
        source.stop(now + 0.06);
      },
    };
  }

  /** Troca a música. Pedir a que já está tocando não muda nada; `null` deixa só os sons. */
  playMusic(music: Music | null) {
    if (music?.file === this.music?.file) return;
    this.music = music;
    const { context, track } = this;
    if (track && context) {
      track.gain.gain.setTargetAtTime(0, context.currentTime, MUSIC_FADE / 3);
      setTimeout(() => track.element.pause(), MUSIC_FADE * 1000);
    }
    this.track = null;
    this.startMusic();
  }

  /** Abaixa a música, com o jogo pausado. */
  duckMusic(ducked: boolean) {
    this.ducked = ducked;
    if (!this.context || !this.music) return;
    this.track?.gain.gain.setTargetAtTime(this.musicVolume, this.context.currentTime, 0.08);
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(enabled ? MASTER_VOLUME : 0, this.context.currentTime, 0.02);
    }
  }

  setTimeScale(timeScale: number) {
    this.timeScale = timeScale;
    const { context } = this;
    if (!context) return;
    this.voices.forEach((voice) =>
      voice.source.playbackRate.setTargetAtTime(this.rateOf(voice), context.currentTime, 0.03),
    );
  }

  private rateOf({ baseRate, tied }: Voice) {
    return baseRate * (tied ? this.timeScale : Math.sqrt(this.timeScale));
  }

  private get musicVolume() {
    return (this.music?.volume ?? 0) * (this.ducked ? DUCKED : 1);
  }

  private startMusic() {
    const { context, master, music } = this;
    if (!context || !master || !music || this.track) return;
    const element = new Audio(assetUrl(music.file));
    const gain = context.createGain();
    element.loop = music.loop;
    gain.gain.value = this.musicVolume;
    context.createMediaElementSource(element).connect(gain).connect(master);
    this.track = { element, gain };
    this.resumeMusic();
  }

  private resumeMusic() {
    const { track } = this;
    if (!track || track.element.ended || document.hidden) return;
    // sem a música, o jogo continua
    track.element.play().catch((error: unknown) => console.warn('A música não tocou.', error));
  }

  private readonly unlock = () => {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = this.enabled ? MASTER_VOLUME : 0;
      const compressor = this.context.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.002;
      compressor.release.value = 0.14;
      this.master.connect(compressor).connect(this.context.destination);
    }
    if (this.context.state !== 'running') void this.context.resume().catch(() => undefined);
    this.startMusic();
  };

  private readonly followTab = () => {
    if (!this.context) return;
    if (document.hidden) this.track?.element.pause();
    else this.resumeMusic();
    void (document.hidden ? this.context.suspend() : this.context.resume()).catch(() => undefined);
  };
}
