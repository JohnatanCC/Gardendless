import type { Sound } from '@/engine/audio/AudioEngine';

/** Atalho para os arquivos `public/<pasta>/<nome>-1.wav`, `-2.wav`… */
export const soundsIn =
  (folder: string) =>
  (name: string, versions: number, volume: number): Sound => ({
    files: Array.from({ length: versions }, (_, i) => `${folder}/${name}-${i + 1}.wav`),
    volume,
  });
