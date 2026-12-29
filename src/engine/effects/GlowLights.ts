import { Group, PointLight, type ColorRepresentation, type Vector3 } from 'three';

/** Cada luz real encarece todos os pixels da cena, acesa ou apagada. Por isso são poucas. */
const LIGHT_COUNT = 3;

interface Glow {
  position: Vector3;
  color: ColorRepresentation;
  intensity: number;
}

/** Luzes divididas por todas as plantas: a cada quadro, as mais fortes ficam com elas. */
export class GlowLights {
  readonly object = new Group();
  private readonly lights = Array.from({ length: LIGHT_COUNT }, () => {
    const light = new PointLight('#ffffff', 0, 4.2, 1.3);
    this.object.add(light);
    return light;
  });
  private glows: Glow[] = [];

  /** Pede luz para este quadro. A posição é lida no fim do quadro. */
  shine(glow: Glow) {
    if (glow.intensity > 0.01) this.glows.push(glow);
  }

  update() {
    this.glows.sort((a, b) => b.intensity - a.intensity);
    this.lights.forEach((light, i) => {
      const glow = this.glows[i];
      light.intensity = glow?.intensity ?? 0;
      if (!glow) return;
      light.position.copy(glow.position);
      light.color.set(glow.color);
    });
    this.glows = [];
  }
}
