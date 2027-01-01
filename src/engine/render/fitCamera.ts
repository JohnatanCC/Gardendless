import { MathUtils, Vector3 } from 'three';

interface FitOptions {
  /** Tamanho da tela, em pixels. */
  screen: { width: number; height: number };
  /** Pixels de cada borda que os pontos não podem invadir. */
  margin: { top: number; right: number; bottom: number; left: number };
  /** Inclinação para baixo, em graus: 0 olha para o horizonte, 90 olha reto para o chão. */
  pitch: number;
  /** Abertura vertical, em graus. Menor = menos perspectiva. */
  fov: number;
}

/**
 * A câmera mais próxima que mostra todos os pontos dentro das margens, olhando para o fundo do
 * jardim. O alvo é o ponto do chão no meio da tela.
 */
export function fitCamera(
  points: readonly Vector3[],
  { screen, margin, pitch, fov }: FitOptions,
): { position: Vector3; target: Vector3 } {
  const angle = MathUtils.degToRad(pitch);
  const right = new Vector3(1, 0, 0);
  const up = new Vector3(0, Math.cos(angle), -Math.sin(angle));
  const forward = new Vector3(0, -Math.sin(angle), -Math.cos(angle));

  // inclinação do raio que passa por cada borda livre da tela
  const slope = Math.tan(MathUtils.degToRad(fov / 2)) / (screen.height / 2);
  const middle = { x: screen.width / 2, y: screen.height / 2 };
  const horizontal = limits(points, right, forward, {
    low: (margin.left - middle.x) * slope,
    high: (middle.x - margin.right) * slope,
  });
  const vertical = limits(points, up, forward, {
    low: (margin.bottom - middle.y) * slope,
    high: (middle.y - margin.top) * slope,
  });

  // quem pede mais distância manda; o outro lado fica com a sobra dividida ao meio
  const depth = Math.min(horizontal.depth, vertical.depth);
  const position = new Vector3()
    .addScaledVector(right, horizontal.centerAt(depth))
    .addScaledVector(up, vertical.centerAt(depth))
    .addScaledVector(forward, depth);
  const target = position.clone().addScaledVector(forward, position.y / Math.sin(angle));
  return { position, target };
}

/** Até onde a câmera pode avançar em uma direção da tela, e onde ela fica centralizada. */
function limits(
  points: readonly Vector3[],
  axis: Vector3,
  forward: Vector3,
  { low, high }: { low: number; high: number },
) {
  const most = Math.min(...points.map((point) => point.dot(axis) - low * point.dot(forward)));
  const least = Math.max(...points.map((point) => point.dot(axis) - high * point.dot(forward)));
  return {
    depth: (most - least) / (high - low),
    centerAt: (depth: number) => (most + least + (low + high) * depth) / 2,
  };
}
