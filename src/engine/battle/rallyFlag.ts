import {
  CanvasTexture,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  Shape,
  SRGBColorSpace,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bare, paint, placed, withSmoothNormals } from '../render/cartoonMesh';
import { THIN_INK } from '../render/ink';
import { characterToon } from '../render/toon';

/** O pano, a partir do mastro: largura, altura e a que altura da mão ele começa. */
const CLOTH = { width: 0.74, height: 0.56, from: 0.72 };
const POLE = { top: 1.34, bottom: -0.28 };
const PIXELS = 256;

/** O meio da bandeira, em volta de onde ela gira quando cai. */
export const FLAG_CENTER = [0.2, 0.6, 0] as const;

/** Um cérebro rosa de adesivo, com borda clara, no meio do pano vermelho. */
function paintCloth(pen: CanvasRenderingContext2D) {
  const red = pen.createLinearGradient(0, 0, PIXELS, PIXELS);
  red.addColorStop(0, '#f0242c');
  red.addColorStop(1, '#c40f1d');
  pen.fillStyle = red;
  pen.fillRect(0, 0, PIXELS, PIXELS);
  const lobes = [
    [88, 118, 34],
    [112, 86, 34],
    [150, 82, 34],
    [180, 108, 32],
    [178, 142, 30],
    [144, 148, 36],
    [106, 146, 32],
  ];
  const blob = (grow: number, color: string) => {
    pen.fillStyle = color;
    pen.beginPath();
    for (const [x, y, r] of lobes) {
      pen.moveTo(x + r + grow, y);
      pen.arc(x, y, r + grow, 0, Math.PI * 2);
    }
    pen.fill();
    pen.beginPath();
    pen.roundRect(130 - grow, 160 - grow, 28 + grow * 2, 40 + grow * 2, 12);
    pen.fill();
  };
  blob(15, '#f4f0ec');
  blob(6, '#7d2f4c');
  blob(0, '#f19aa9');
  pen.strokeStyle = '#a84766';
  pen.lineWidth = 7;
  pen.lineCap = 'round';
  // os sulcos: um no meio e as dobras para os lados
  pen.stroke(
    new Path2D(
      'M132 58C122 82 142 98 128 120S136 158 126 174M78 104C94 98 104 108 100 122M92 148C106 138 116 146 112 160' +
        'M158 74C152 90 168 96 178 88M150 118C166 108 182 118 180 132M152 150C162 140 176 146 176 158',
    ),
  );
  pen.strokeStyle = '#ffc6cd';
  pen.lineWidth = 6;
  pen.stroke(new Path2D('M90 88C96 74 106 68 116 66M152 62C162 62 172 68 178 78'));
}

function clothMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PIXELS;
  paintCloth(canvas.getContext('2d')!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return characterToon({ map });
}

/** Pano ondulado, com a ponta rasgada. */
function clothShape() {
  const shape = new Shape();
  const corners = [
    [0, 0],
    [0.3, 0.03],
    [0.6, -0.02],
    [0.97, 0.05],
    [0.86, 0.24],
    [1, 0.36],
    [0.9, 0.6],
    [1, 0.98],
    [0.5, 1.03],
    [0, 1],
  ];
  corners.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const cloth = new ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false });
  const { position, uv } = cloth.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y] = [position.getX(i), position.getY(i)];
    uv.setXY(i, x, y);
    position.setXY(i, x * CLOTH.width, y * CLOTH.height);
  }
  cloth.translate(0.02, CLOTH.from, -0.025);
  cloth.computeVertexNormals();
  return withSmoothNormals(cloth);
}

function poleShape() {
  const piece = (geometry: BufferGeometry, color: string, y: number) =>
    paint(bare(geometry).applyMatrix4(placed(0, y, 0)), (brush) => brush.set(color));
  const wrap = () => new CylinderGeometry(0.052, 0.052, 0.09, 10);
  return withSmoothNormals(
    mergeGeometries([
      piece(
        new CylinderGeometry(0.036, 0.03, POLE.top - POLE.bottom, 10),
        '#9a6236',
        (POLE.top + POLE.bottom) / 2,
      ),
      piece(wrap(), '#d3141f', CLOTH.from + 0.08),
      piece(wrap(), '#d3141f', CLOTH.from + CLOTH.height - 0.08),
    ]),
  );
}

function build() {
  const pole = poleShape();
  const cloth = clothShape();
  return {
    pole,
    cloth,
    wood: characterToon({ vertexColors: true }),
    fabric: clothMaterial(),
  };
}
let parts: ReturnType<typeof build> | null = null;

/** A bandeira do zumbi-bandeira, com a mão na origem. Malhas e pintura são divididas entre todas. */
export function createFlag() {
  parts ??= build();
  const { pole, cloth, wood, fabric } = parts;
  const flag = new Group();
  flag.add(
    new Mesh(pole, wood),
    new Mesh(pole, THIN_INK),
    new Mesh(cloth, fabric),
    new Mesh(cloth, THIN_INK),
  );
  return flag;
}
