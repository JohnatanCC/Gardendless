export interface Random {
  /** Número de 0 (inclusive) a 1 (exclusive). */
  next(): number;
  range(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
}

function fromSource(next: () => number): Random {
  return {
    next,
    range: (min, max) => min + (max - min) * next(),
    pick: (items) => items[Math.floor(next() * items.length)],
  };
}

/** Sorteio repetível: a mesma semente monta sempre o mesmo cenário. */
export function createRandom(seed: number): Random {
  let state = Math.max(1, Math.floor(seed) % 2147483647);
  return fromSource(() => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  });
}

/** Sorteio comum, para efeitos e reações que devem variar a cada vez. */
export const dice: Random = fromSource(Math.random);

/** Transforma um texto em semente. */
export function seedFrom(text: string) {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0) % 2147483646 || 1;
}
