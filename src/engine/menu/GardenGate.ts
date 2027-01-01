import {
  BoxGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { damp } from '@/core/math';
import { createRandom } from '@/core/random';
import type { Frame } from '../frame';
import { THIN_INK } from '../render/ink';
import { builder } from '../scenery/cemetery';
import { leafyBlob } from '../scenery/foliage';
import { drawing, letter, type MenuScene, type MenuSpot } from './spot';

interface Options {
  /** Tela em pé: a placa fica em cima da lápide, e não ao lado. */
  tall: boolean;
  lowDetail: boolean;
  soundOn: boolean;
  won: number;
  levels: number;
}

const PLATES = [
  { id: 'play', label: 'Jogar', color: '#f59a2c' },
  { id: 'garden', label: 'Jardim', color: '#55b53a' },
  { id: 'almanac', label: 'Almanaque', color: '#3aa5d6' },
] as const;
const PLATE = { width: 2.02, height: 0.6 };
const THIN = { ink: THIN_INK };

/** A entrada do jogo: a árvore com a placa, a lápide com os botões e o vaso do som. */
export class GardenGate implements MenuScene {
  readonly object = new Group();
  readonly spots: MenuSpot[] = [];
  hot: string | null = null;
  /** A flor do vaso fica de pé com o som ligado e murcha com ele desligado. */
  soundOn: boolean;

  private readonly random = createRandom(7);
  private readonly pressed = new Map<string, number>();
  private readonly sign = new Group();
  private readonly flower = new Group();
  private droop: number;

  constructor({ tall, lowDetail, soundOn, won, levels }: Options) {
    this.soundOn = soundOn;
    this.droop = soundOn ? 0 : 1;
    // em pé, o tronco é mais comprido, para a placa passar por cima da lápide
    const trunk = tall ? 1.2 : 0;
    const tree = this.tree(lowDetail, `${won} de ${levels} fases`, trunk);
    const stone = this.stone();
    const pot = this.pot();
    if (tall) {
      tree.scale.setScalar(1.62);
      tree.position.set(-2.25, trunk * 1.62, -1.3);
      stone.position.set(0, 0, -0.3);
      pot.position.set(1.72, 0, 0.75);
    } else {
      tree.position.set(-3.75, 0, -0.7);
      tree.scale.setScalar(1.12);
      stone.position.set(2.55, 0, 0);
      stone.rotation.y = -0.1;
      pot.position.set(4.35, 0, 0.55);
    }
    this.object.add(tree, stone, pot);
  }

  update({ dt, time }: Frame) {
    for (const { id, object } of this.spots) {
      const on = damp(this.pressed.get(id) ?? 0, this.hot === id ? 1 : 0, 14, dt);
      this.pressed.set(id, on);
      object.scale.setScalar(1 + 0.07 * on);
      object.rotation.z = Math.sin(time * 9) * 0.018 * on;
    }
    this.sign.rotation.z = Math.sin(time * 1.1) * 0.03;
    this.droop = damp(this.droop, this.soundOn ? 0 : 1, 6, dt);
    // com som, ela dança no compasso
    const dance = Math.sin(time * 4.2) * 0.13 * (1 - this.droop);
    this.flower.rotation.z = dance + 1.35 * this.droop;
  }

  /** `trunk` é quanto o tronco desce além do normal. */
  private tree(lowDetail: boolean, progress: string, trunk: number) {
    const tree = new Group();
    const part = builder(tree);
    const look = { random: this.random, lowDetail };
    const bark = '#8a5636';
    const limb = (radius: number, ...points: [number, number, number][]) =>
      new TubeGeometry(
        new CatmullRomCurve3(points.map((point) => new Vector3(...point))),
        14,
        radius,
        10,
      );
    part(
      limb(0.3, [0, -0.1 - trunk, 0], [0.13, 1.1 - trunk / 2, 0], [-0.1, 2.3, 0], [0.05, 3.6, 0]),
      bark,
    );
    part(limb(0.13, [-0.02, 2.5, 0.05], [0.8, 2.96, 0.2], [2.35, 3.02, 0.28]), bark);
    for (const [x, turn] of [
      [-0.32, 0.5],
      [0.36, -0.5],
    ]) {
      part(new CylinderGeometry(0.08, 0.2, 0.5, 8), bark, [x, 0.12 - trunk, 0.1]).rotation.z =
        -turn;
    }
    const leaves = ['#2f8f4a', '#9ad650'] as const;
    const crown = leafyBlob(
      [
        [0, 4.1, -0.1, 0.95],
        [-0.85, 3.75, 0, 0.72],
        [0.85, 3.9, 0, 0.74],
        [-0.3, 4.75, -0.1, 0.72],
        [0.5, 4.7, -0.1, 0.62],
      ],
      leaves,
      60,
      look,
    );
    const tip = leafyBlob(
      [
        [2.42, 3.08, 0.25, 0.28],
        [2.68, 2.98, 0.25, 0.2],
      ],
      leaves,
      12,
      look,
    );
    tree.add(crown, tip);

    // a placa balança pendurada no galho
    const { sign } = this;
    sign.position.set(1.42, 2.98, 0.32);
    const wood = builder(sign);
    for (const x of [-0.72, 0.72]) {
      wood(new CylinderGeometry(0.025, 0.025, 0.5, 6), '#d9c08a', [x, -0.2, 0], { ink: null });
      wood(new CylinderGeometry(0.02, 0.02, 0.3, 6), '#d9c08a', [x * 0.7, -1.14, 0], { ink: null });
    }
    wood(new RoundedBoxGeometry(2.2, 0.72, 0.14, 2, 0.06), '#c98648', [0, -0.72, 0]);
    wood(new RoundedBoxGeometry(1.5, 0.36, 0.12, 2, 0.05), '#a9683a', [0, -1.38, 0]);
    const name = drawing(2.1, 0.7, (pen) =>
      letter(pen, 'Gardendless', { size: 0.42, maxWidth: 1.94, fill: '#fff3c9' }),
    );
    name.mesh.position.set(0, -0.72, 0.085);
    const count = drawing(1.45, 0.34, (pen) => letter(pen, progress, { size: 0.21 }));
    count.mesh.position.set(0, -1.38, 0.075);
    sign.add(name.mesh, count.mesh);
    tree.add(sign);
    return tree;
  }

  private stone() {
    // o degrau deixa as placas acima das plantas da frente
    const whole = new Group();
    builder(whole)(new RoundedBoxGeometry(3.3, 0.55, 1.1, 2, 0.06), '#73768f', [0, 0.2, 0]);
    const stone = new Group();
    stone.position.y = 0.45;
    whole.add(stone);
    const part = builder(stone);
    const shape = new Shape();
    shape.moveTo(-1.28, 0).lineTo(1.28, 0).lineTo(1.28, 2.45);
    shape.bezierCurveTo(1.28, 3.85, -1.28, 3.85, -1.28, 2.45);
    part(
      new ExtrudeGeometry(shape.closePath(), {
        depth: 0.34,
        bevelSize: 0.05,
        bevelThickness: 0.05,
        bevelSegments: 2,
        curveSegments: 20,
      }).translate(0, 0, -0.2),
      '#a3a6bd',
    );
    part(new BoxGeometry(2.95, 0.3, 0.85), '#85889f', [0, 0.08, 0]);
    for (const [x, y, size] of [
      [-1.2, 0.3, 0.2],
      [1.12, 0.28, 0.24],
      [1.2, 1.9, 0.13],
      [-0.85, 3.22, 0.16],
    ]) {
      part(new SphereGeometry(size, 12, 8).scale(1.2, 0.6, 1), '#6fae55', [x, y, 0.16], THIN);
    }
    const epitaph = drawing(1.9, 0.85, (pen) => {
      const carved = { stroke: null, fill: '#5a5d78' };
      letter(pen, 'Aqui jaz', { size: 0.25, y: -0.22, ...carved });
      letter(pen, 'o tédio', { size: 0.38, y: 0.12, ...carved });
    });
    epitaph.mesh.position.set(0, 2.83, 0.2);
    stone.add(epitaph.mesh);

    PLATES.forEach(({ id, label, color }, i) => {
      const plate = new Group();
      plate.position.set(0, 2.06 - i * 0.7, 0.25);
      builder(plate)(new RoundedBoxGeometry(PLATE.width, PLATE.height, 0.18, 3, 0.08), color);
      const text = drawing(PLATE.width, PLATE.height, (pen) => letter(pen, label, { size: 0.34 }));
      text.mesh.position.z = 0.1;
      plate.add(text.mesh);
      stone.add(plate);
      this.addSpot(id, plate, [PLATE.width, PLATE.height]);
    });
    return whole;
  }

  private pot() {
    const pot = new Group();
    // o botão cobre o vaso e a flor, então a origem fica no meio dos dois
    const all = new Group();
    all.position.y = 0.62;
    pot.add(all);
    const part = builder(all);
    const profile = [
      [0, 0],
      [0.24, 0],
      [0.34, 0.42],
      [0.4, 0.42],
      [0.4, 0.56],
      [0.3, 0.56],
      [0.28, 0.5],
      [0, 0.5],
    ].map(([x, y]) => new Vector2(x, y));
    part(new LatheGeometry(profile, 20), '#d97a45', [0, -0.62, 0]);
    const { flower } = this;
    flower.position.y = -0.12;
    const petal = builder(flower);
    petal(new CylinderGeometry(0.045, 0.055, 0.5, 8), '#4f9d3a', [0, 0.2, 0], THIN);
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      petal(
        new SphereGeometry(0.12, 12, 8).scale(1, 1, 0.5),
        '#ff8fb6',
        [Math.cos(angle) * 0.19, 0.58 + Math.sin(angle) * 0.19, 0.03],
        THIN,
      );
    }
    petal(new SphereGeometry(0.15, 14, 10).scale(1, 1, 0.6), '#ffd75e', [0, 0.58, 0.1], THIN);
    all.add(flower);
    this.addSpot('sound', all, [0.95, 1.3]);
    return pot;
  }

  private addSpot(id: string, object: Object3D, size: MenuSpot['size']) {
    this.spots.push({ id, object, size });
  }
}
