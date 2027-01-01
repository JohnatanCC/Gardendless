import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { hatShape } from './hats';

describe('balde', () => {
  const shape = hatShape('bucket');
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox!;
  const middle = shape.boundingBox!.getCenter(new Vector3());
  const bucket = new Mesh(shape, new MeshBasicMaterial({ side: DoubleSide }));
  const firstHit = (from: Vector3, way: Vector3) =>
    new Raycaster(from, way).intersectObject(bucket)[0]?.distance ?? Infinity;

  it('é oco: por baixo só se encontra o fundo dele, lá em cima', () => {
    const below = new Vector3(middle.x, min.y - 0.1, middle.z);
    expect(firstHit(below, new Vector3(0, 1, 0))).toBeGreaterThan((max.y - min.y) * 0.8);
  });

  it('tem a largura da cabeça, com folga para ela entrar', () => {
    const inside = new Vector3(middle.x, min.y + 0.1, middle.z);
    const room = firstHit(inside, new Vector3(1, 0, 0));
    // a cabeça do zumbi-básico tem 0,23 de raio, e o chapéu nela encolhe para 0,8
    expect(room).toBeGreaterThan(0.23 / 0.8);
    expect(room).toBeLessThan(0.3 / 0.8);
  });

  it('mostra as faces para fora', () => {
    const solid = new Mesh(shape, new MeshBasicMaterial());
    const outside = new Vector3(middle.x + 2, (min.y + max.y) / 2, middle.z);
    const [hit] = new Raycaster(outside, new Vector3(-1, 0, 0)).intersectObject(solid);
    expect(hit.point.x).toBeGreaterThan(middle.x);
  });
});

describe('vaso', () => {
  const shape = hatShape('pot');
  const pot = new Mesh(shape, new MeshBasicMaterial({ side: DoubleSide }));
  const middle = new Vector3(-0.025, 0, -0.025);
  /** Do meio do vaso para fora, na altura dos olhos. Zero é a frente do rosto. */
  const wallAt = (degrees: number, y = 0.27) => {
    const angle = (degrees * Math.PI) / 180;
    const way = new Vector3(Math.sin(angle), 0, Math.cos(angle));
    return new Raycaster(middle.clone().setY(y), way).intersectObject(pot)[0]?.distance ?? Infinity;
  };

  it('tem um buraco na frente dos dois olhos', () => {
    // onde eles ficam na cabeça do zumbi-básico
    for (const eye of [-45, -25, 35, 60, 85]) expect(wallAt(eye)).toBe(Infinity);
  });

  it('atrás continua inteiro, com a cabeça dentro', () => {
    for (const back of [150, 180, 210, 240]) {
      expect(wallAt(back)).toBeGreaterThan(0.3);
      expect(wallAt(back)).toBeLessThan(0.38);
    }
  });

  it('é oco por baixo e tem terra em cima', () => {
    const up = new Raycaster(middle.clone().setY(-0.2), new Vector3(0, 1, 0));
    expect(up.intersectObject(pot)[0].distance).toBeGreaterThan(0.6);
    // ao lado da flor
    const down = new Raycaster(middle.clone().add(new Vector3(0.18, 2, 0)), new Vector3(0, -1, 0));
    const [hit] = down.intersectObject(pot);
    const [r, g, b] = new Vector3()
      .fromBufferAttribute(shape.attributes.color as never, hit.face!.a)
      .toArray();
    expect(r).toBeLessThan(0.2);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
  });
});
