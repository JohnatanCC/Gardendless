import type { PlantFamily } from '@/domain/types';

interface Family {
  name: string;
  /** O fundo do retrato, igual em todas as plantas da família. */
  colors: readonly [top: string, bottom: string];
}

export const FAMILIES: Record<PlantFamily, Family> = {
  pea: { name: 'Ervilhas', colors: ['#b4e56b', '#5a9e30'] },
  fire: { name: 'Fogo', colors: ['#c22a22', '#6a0f12'] },
  explosive: { name: 'Explosivas', colors: ['#ffa845', '#e0601a'] },
  ice: { name: 'Geladas', colors: ['#62d8ee', '#1a83b4'] },
  strength: { name: 'Força', colors: ['#2f8a47', '#124a2a'] },
  sun: { name: 'Solares', colors: ['#ffe660', '#eeaa14'] },
  defense: { name: 'Defensivas', colors: ['#e3c69a', '#a67a4a'] },
  launcher: { name: 'Lançadoras', colors: ['#8c5d40', '#452819'] },
  piercing: { name: 'Perfurantes', colors: ['#e4e9ee', '#87929e'] },
};
