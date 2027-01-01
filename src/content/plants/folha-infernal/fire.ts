import { Color, MeshBasicMaterial } from 'three';

/** As cores do fogo, do contorno para o miolo. */
export const FIRE = {
  edge: new Color('#6b1408'),
  red: new Color('#e8330c'),
  orange: new Color('#ff7a14'),
  yellow: new Color('#ffc928'),
  white: new Color('#fff6cf'),
};

/** Faíscas que sobem da planta, do tornado e do caminho. */
export const EMBERS = ['#ffe27a', '#ffa928', '#ff6a14'].map(
  (color) => new MeshBasicMaterial({ color }),
);

export const fireUniforms = () => ({
  uEdge: { value: FIRE.edge },
  uRed: { value: FIRE.red },
  uOrange: { value: FIRE.orange },
  uYellow: { value: FIRE.yellow },
  uWhite: { value: FIRE.white },
});

export const FIRE_COLORS_GLSL = 'uniform vec3 uEdge, uRed, uOrange, uYellow, uWhite;';
