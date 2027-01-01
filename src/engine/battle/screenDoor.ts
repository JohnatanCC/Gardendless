import {
  BoxGeometry,
  CanvasTexture,
  Group,
  Mesh,
  SphereGeometry,
  SRGBColorSpace,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bare, paint, placed, withSmoothNormals } from '../render/cartoonMesh';
import { THIN_INK } from '../render/ink';
import { characterToon } from '../render/toon';

/** A origem é o meio da porta, e a frente dela olha para +Z. */
const DOOR = { width: 0.66, height: 0.98, bar: 0.09, depth: 0.07 };
/** A altura da travessa do meio. */
const RAIL = -0.12;
const CANVAS = { width: 192, height: 288 };

const WOOD = '#d9853b';
const DARK_WOOD = '#b9652a';

/** Tela cinza de arame claro, com um remendo e um rasgo escuro. */
function paintScreen(pen: CanvasRenderingContext2D) {
  const { width, height } = CANVAS;
  const gray = pen.createLinearGradient(0, 0, width, height);
  gray.addColorStop(0, '#93a3a8');
  gray.addColorStop(1, '#6c7d84');
  pen.fillStyle = gray;
  pen.fillRect(0, 0, width, height);
  pen.strokeStyle = '#d5dfe1';
  pen.lineWidth = 3.5;
  pen.beginPath();
  for (let x = -height; x < width; x += 24) {
    pen.moveTo(x, 0);
    pen.lineTo(x + height, height);
    pen.moveTo(x, height);
    pen.lineTo(x + height, 0);
  }
  pen.stroke();

  const ink = '#2b3a40';
  // o rasgo, com os fios soltos em volta
  pen.fillStyle = ink;
  pen.fill(new Path2D('M104 46L128 62L150 58L142 82L158 104L132 100L116 118L112 90L92 76Z'));
  pen.strokeStyle = '#eef4f4';
  pen.lineWidth = 4;
  pen.stroke(new Path2D('M128 62L134 76M158 104L142 94M112 90L122 84'));
  // o remendo de pano, com pontos grossos
  pen.fillStyle = '#c8b273';
  pen.strokeStyle = ink;
  pen.lineWidth = 5;
  const patch = new Path2D('M34 212L84 204L92 248L42 258Z');
  pen.fill(patch);
  pen.stroke(patch);
  pen.stroke(new Path2D('M50 202L52 216M70 198L72 212M52 250L54 264M74 244L76 258'));
}

function screenMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS.width;
  canvas.height = CANVAS.height;
  paintScreen(canvas.getContext('2d')!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return characterToon({ map });
}

function frameShape() {
  const { width, height, bar, depth } = DOOR;
  const piece = (geometry: BufferGeometry, color: string, x: number, y: number, z = 0) =>
    paint(bare(geometry).applyMatrix4(placed(x, y, z)), (brush) => brush.set(color));
  const post = () => new BoxGeometry(bar, height, depth);
  const beam = (thick: number) => new BoxGeometry(width - bar * 2, thick, depth * 0.92);
  const [side, end] = [(width - bar) / 2, (height - bar) / 2];
  const knob = [side, RAIL + 0.08, depth / 2 + 0.02] as const;
  return withSmoothNormals(
    mergeGeometries([
      piece(post(), WOOD, -side, 0),
      piece(post(), WOOD, side, 0),
      piece(beam(bar), WOOD, 0, end),
      piece(beam(bar * 1.3), WOOD, 0, -end),
      piece(beam(bar * 0.8), DARK_WOOD, 0, RAIL),
      piece(new SphereGeometry(0.035, 10, 8), '#f2cf5b', ...knob),
    ]),
  );
}

function build() {
  const { width, height, bar } = DOOR;
  return {
    frame: frameShape(),
    screen: new BoxGeometry(width - bar, height - bar, 0.02),
    wood: characterToon({ vertexColors: true }),
    wire: screenMaterial(),
  };
}
let parts: ReturnType<typeof build> | null = null;

/** A porta de tela do zumbi-porta. Malhas e pintura são divididas entre todas. */
export function createDoor() {
  parts ??= build();
  const { frame, screen, wood, wire } = parts;
  const door = new Group();
  door.add(new Mesh(frame, wood), new Mesh(frame, THIN_INK), new Mesh(screen, wire));
  return door;
}
