import { readFileSync } from 'node:fs';

/** Segundos de cada trecho medido. */
const MOMENT = 0.0464;
const HEADER = 44;

/** Peso do ouvido para cada frequência (curva A): graves e agudos extremos contam pouco. */
function earWeight(hertz: number) {
  const f = hertz ** 2;
  const bottom = (f + 20.6 ** 2) * (f + 12194 ** 2) * Math.sqrt((f + 107.7 ** 2) * (f + 737.9 ** 2));
  return (1.2589 * 12194 ** 2 * f ** 2) / bottom;
}

/** Transformada rápida de Fourier, no lugar. */
function transform(re: Float64Array, im: Float64Array) {
  const size = re.length;
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j]] = [re[j], re[i]];
  }
  for (let length = 2; length <= size; length <<= 1) {
    const half = length / 2;
    for (let k = 0; k < half; k++) {
      const angle = (-2 * Math.PI * k) / length;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      for (let a = k; a < size; a += length) {
        const b = a + half;
        const real = re[b] * cos - im[b] * sin;
        const imaginary = re[b] * sin + im[b] * cos;
        re[b] = re[a] - real;
        im[b] = im[a] - imaginary;
        re[a] += real;
        im[a] += imaginary;
      }
    }
  }
}

/** Altura percebida do trecho mais forte de um .wav do jogo, em decibéis, com o volume em 1. */
export function loudness(file: string) {
  const bytes = readFileSync(file);
  const samples = new Int16Array(bytes.buffer.slice(bytes.byteOffset + HEADER));
  const rate = bytes.readUInt32LE(24);
  const size = 2 ** Math.round(Math.log2(rate * MOMENT));
  const weights = Array.from({ length: size / 2 }, (_, k) => earWeight((k * rate) / size) ** 2);
  let loudest = 0;
  for (let start = 0; start < samples.length; start += size) {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    for (let i = 0; i < size; i++) {
      const fade = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size);
      re[i] = ((samples[start + i] ?? 0) / 32768) * fade;
    }
    transform(re, im);
    loudest = Math.max(
      loudest,
      weights.reduce((sum, weight, k) => sum + (re[k] ** 2 + im[k] ** 2) * weight, 0),
    );
  }
  return 10 * Math.log10(loudest / (size ** 2 / 4) + 1e-12);
}
