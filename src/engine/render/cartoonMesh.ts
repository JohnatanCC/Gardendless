import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
  type Material,
  type Object3D,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { INK } from './ink';

const pointKey = (attribute: BufferAttribute, i: number) =>
  [attribute.getX(i), attribute.getY(i), attribute.getZ(i)]
    .map((value) => Math.round(value * 5e3))
    .join();

/** Calcula normais contínuas para o contorno não abrir nas quinas. */
export function withSmoothNormals<T extends BufferGeometry>(geometry: T): T {
  const bare = new BufferGeometry();
  bare.setAttribute('position', geometry.attributes.position.clone());
  if (geometry.index) bare.setIndex(geometry.index.clone());
  const merged = mergeVertices(bare, 1e-4);
  merged.computeVertexNormals();

  const positions = merged.attributes.position as BufferAttribute;
  const normals = merged.attributes.normal;
  const byPoint = new Map<string, [number, number, number]>();
  for (let i = 0; i < positions.count; i++) {
    byPoint.set(pointKey(positions, i), [normals.getX(i), normals.getY(i), normals.getZ(i)]);
  }

  const source = geometry.attributes.position as BufferAttribute;
  const smooth = new Float32Array(source.count * 3);
  for (let i = 0; i < source.count; i++) {
    smooth.set(byPoint.get(pointKey(source, i)) ?? [0, 1, 0], i * 3);
  }
  geometry.setAttribute('smoothNormal', new BufferAttribute(smooth, 3));
  return geometry;
}

/** Junta os vértices repetidos e recalcula as normais, para a peça ficar arredondada. */
export function rounded(geometry: BufferGeometry) {
  geometry.deleteAttribute('normal');
  const merged = mergeVertices(geometry, 1e-4);
  merged.computeVertexNormals();
  return merged;
}

/** Tira índice e UV, para poder juntar geometrias de origens diferentes. */
export function bare(geometry: BufferGeometry) {
  const result = geometry.index ? geometry.toNonIndexed() : geometry;
  result.deleteAttribute('uv');
  return result;
}

/** Pinta a geometria vértice a vértice. */
export function paint(
  geometry: BufferGeometry,
  brush: (color: Color, x: number, y: number, z: number) => void,
) {
  const positions = geometry.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const color = new Color();
  for (let i = 0; i < positions.count; i++) {
    brush(color, positions.getX(i), positions.getY(i), positions.getZ(i));
    colors.set([color.r, color.g, color.b], i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}

interface CartoonOptions {
  /** Material do contorno, ou `null` para não ter contorno. */
  ink?: Material | null;
  shadow?: boolean;
}

/** Uma peça sólida com contorno. */
export function cartoonMesh(
  geometry: BufferGeometry,
  material: Material,
  { ink = INK, shadow = true }: CartoonOptions = {},
) {
  withSmoothNormals(geometry);
  const group = new Group();
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = shadow;
  group.add(mesh);
  if (ink) group.add(new Mesh(geometry, ink));
  return group;
}

interface InstancesOptions {
  ink?: Material | null;
  castShadow?: boolean;
  receiveShadow?: boolean;
  colors?: readonly Color[];
}

/** Muitas cópias da mesma peça em uma única chamada de desenho. */
export function cartoonInstances(
  geometry: BufferGeometry,
  material: Material,
  matrices: readonly Matrix4[],
  { ink = INK, castShadow = true, receiveShadow = true, colors }: InstancesOptions = {},
) {
  if (ink) withSmoothNormals(geometry);
  const group = new Group();
  const mesh = new InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((matrix, i) => {
    mesh.setMatrixAt(i, matrix);
    if (colors) mesh.setColorAt(i, colors[i]);
  });
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.frustumCulled = false;
  group.add(mesh);
  if (ink) group.add(outlineInstances(mesh, ink));
  return group;
}

/** Contorno que acompanha as mesmas posições de um grupo de cópias. */
export function outlineInstances(mesh: InstancedMesh, ink: Material) {
  const outline = new InstancedMesh(mesh.geometry, ink, mesh.count);
  outline.instanceMatrix = mesh.instanceMatrix;
  outline.frustumCulled = false;
  return outline;
}

interface Placement {
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
  scale?: number;
  /** Escala só na altura; sem ela, usa `scale`. */
  scaleY?: number;
}

export function placed(
  x: number,
  y: number,
  z: number,
  { rotateX = 0, rotateY = 0, rotateZ = 0, scale = 1, scaleY = scale }: Placement = {},
) {
  return new Matrix4().compose(
    new Vector3(x, y, z),
    new Quaternion().setFromEuler(new Euler(rotateX, rotateY, rotateZ, 'YXZ')),
    new Vector3(scale, scaleY, scale),
  );
}

/** Libera da placa de vídeo tudo o que está dentro do objeto. */
export function disposeObject(object: Object3D) {
  object.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    (child.geometry as BufferGeometry).dispose();
    if (child instanceof InstancedMesh) child.dispose();
  });
}
