import {
  BoxGeometry,
  Color,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshToonMaterial,
  Shape,
  SphereGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { damp } from '@/core/math';
import { createRandom } from '@/core/random';
import type { Frame } from '../frame';
import { THIN_INK } from '../render/ink';
import { builder, STONE } from '../scenery/cemetery';
import { drawing, letter, type MenuScene, type MenuSpot } from './spot';

export interface LevelStone {
  id: string;
  number: number;
  /** Retrato de quem estreia na fase. */
  portrait?: string;
  won: boolean;
  /** A próxima a vencer, que chama a pessoa com um brilho. */
  isNext: boolean;
}

const STEP = 1.42;
const DEPTH = 1.5;
const SPACING = 1.42;
const GLOW = new Color('#58a044');

/** De pé, são três por degrau e o chefão sozinho na frente. Deitado, dois degraus de cinco. */
export const yardShape = (tall: boolean, count: number) => {
  const columns = tall ? 3 : 5;
  const rows = Math.ceil(count / columns);
  return { columns, rows, width: columns * SPACING, height: rows * STEP };
};

/** O cemitério das fases: uma lápide para cada, em degraus, da primeira lá em cima à última na frente. */
export class LevelYard implements MenuScene {
  readonly object = new Group();
  readonly spots: MenuSpot[] = [];
  hot: string | null = null;
  private readonly stones: { id: string; group: Group; slab: MeshToonMaterial; on: number }[] = [];
  private readonly random = createRandom(31);
  private next: string | null = null;

  constructor(levels: readonly LevelStone[], tall: boolean) {
    const { columns, rows } = yardShape(tall, levels.length);
    this.terraces(rows);
    levels.forEach((level, i) => {
      const row = Math.floor(i / columns);
      const inRow = Math.min(columns, levels.length - row * columns);
      const group = this.stone(level, i);
      group.position.set(
        ((i % columns) - (inRow - 1) / 2) * SPACING,
        (rows - 1 - row) * STEP,
        (row - rows + 1) * DEPTH,
      );
      group.rotation.y = this.random.range(-0.08, 0.08);
      this.object.add(group);
      if (level.isNext) this.next = level.id;
    });
  }

  update({ dt, time }: Frame) {
    for (const stone of this.stones) {
      const isHot = this.hot === stone.id;
      stone.on = damp(stone.on, isHot ? 1 : 0, 12, dt);
      stone.group.scale.setScalar(1 + 0.08 * stone.on);
      stone.group.rotation.z = Math.sin(time * 11) * 0.03 * stone.on;
      const call = stone.id === this.next ? 0.5 + 0.5 * Math.sin(time * 2.6) : 0;
      stone.slab.emissive.copy(GLOW).multiplyScalar(Math.max(call, stone.on * 0.7));
    }
  }

  /** Cada degrau tem um muro de pedra na frente e grama em cima. */
  private terraces(rows: number) {
    const part = builder(this.object);
    for (let row = 1; row < rows; row++) {
      const top = row * STEP;
      const z = -row * DEPTH - 1.5;
      part(new BoxGeometry(26, STEP, 4.3), '#4a4668', [0, top - STEP / 2 - 0.06, z]);
      part(new RoundedBoxGeometry(26.2, 0.2, 4.5, 2, 0.08), '#55708a', [0, top - 0.1, z]);
      for (let i = 0; i < 16; i++) {
        const width = this.random.range(0.4, 0.85);
        part(
          new RoundedBoxGeometry(width, 0.24, 0.1, 2, 0.05),
          this.random.pick(['#5c5880', '#534f76', '#656089']),
          [(i - 7.5) * 0.95, top - this.random.range(0.45, 1.15), z + 2.16],
          { ink: null },
        );
      }
    }
  }

  private stone({ id, number, portrait, won }: LevelStone, i: number) {
    const group = new Group();
    const part = builder(group);
    const shape = new Shape();
    shape.moveTo(-0.5, 0).lineTo(0.5, 0).lineTo(0.5, 0.72);
    shape.bezierCurveTo(0.5, 1.42, -0.5, 1.42, -0.5, 0.72);
    const slab = part(
      new ExtrudeGeometry(shape.closePath(), {
        depth: 0.18,
        bevelEnabled: false,
        curveSegments: 14,
      }).translate(0, 0, -0.1),
      won ? '#b9b4cf' : STONE[i % STONE.length],
    );
    part(new BoxGeometry(1.18, 0.16, 0.42), '#6f7090', [0, 0.05, 0]);
    for (const x of [-0.45, 0.4]) {
      const moss = new SphereGeometry(this.random.range(0.08, 0.13), 9, 6).scale(1.2, 0.55, 0.9);
      part(moss, '#5f8a66', [x, 0.14, 0.14], { ink: null });
    }

    const draw = (image?: HTMLImageElement) => (pen: CanvasRenderingContext2D) =>
      drawFace(pen, { number, won, image });
    const face = drawing(0.94, 1.1, draw());
    face.mesh.position.set(0, 0.69, 0.09);
    group.add(face.mesh);
    if (portrait) {
      const image = new Image();
      image.onload = () => face.redraw(draw(image));
      image.src = portrait;
    }
    if (won) {
      const star = part(starGeometry(0.2), '#ffd23e', [0.4, 1.1, 0.14], {
        ink: THIN_INK,
        glow: '#6b4a00',
      });
      star.rotation.z = -0.2;
    }

    const middle = new Group();
    middle.position.set(0, 0.64, 0.1);
    group.add(middle);
    this.spots.push({ id, object: middle, size: [1.1, 1.3] });
    const { material } = slab.children[0] as Mesh;
    this.stones.push({ id, group, slab: material as MeshToonMaterial, on: 0 });
    return group;
  }
}

interface Face {
  number: number;
  won: boolean;
  image?: HTMLImageElement;
}

/** O número em cima e, embaixo, quem estreia: em cores se a fase já foi vencida, ou só a sombra. */
function drawFace(pen: CanvasRenderingContext2D, { number, won, image }: Face) {
  letter(pen, String(number), { size: 0.28, y: -0.33, fill: won ? '#ffe27a' : '#fff8e2' });
  pen.save();
  pen.beginPath();
  pen.roundRect(-0.36, -0.15, 0.72, 0.6, 0.1);
  pen.fillStyle = won ? '#8f86c9' : '#565272';
  pen.fill();
  pen.clip();
  if (image) pen.drawImage(won ? image : shadowOf(image), -0.33, -0.15, 0.66, 0.66);
  pen.restore();
  pen.lineWidth = 0.03;
  pen.strokeStyle = '#2f2b4a';
  pen.stroke();
}

function shadowOf(image: HTMLImageElement) {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const pen = canvas.getContext('2d')!;
  pen.drawImage(image, 0, 0);
  pen.globalCompositeOperation = 'source-in';
  pen.fillStyle = '#231f3b';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

function starGeometry(radius: number) {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI / 2 + (i * Math.PI) / 5;
    const reach = i % 2 ? radius * 0.5 : radius;
    const point = [Math.cos(angle) * reach, Math.sin(angle) * reach] as const;
    if (i) shape.lineTo(...point);
    else shape.moveTo(...point);
  }
  return new ExtrudeGeometry(shape.closePath(), { depth: 0.07, bevelEnabled: false });
}
