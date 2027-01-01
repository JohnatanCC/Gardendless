import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
} from 'three';
import { damp } from '@/core/math';
import { IceBlock } from '../battle/IceBlock';
import { cartoonMesh } from '../render/cartoonMesh';
import { THIN_INK } from '../render/ink';
import { characterToon } from '../render/toon';

const WIDTH = 0.96;
const HEIGHT = 1.36;
/** Altura do recorte acima das rodinhas. */
const LIFT = 0.16;
/** Quanto ele tomba quando cai de vez, e segundos até levantar. */
const DOWN = 1.35;
const DOWN_TIME = 1.1;
/** Raio do gelo em volta das rodinhas. */
const ICE_RADIUS = 0.42;

/** O contorno do recorte: cabeça grande, ombros e os braços para a frente. */
function outline() {
  const shape = new Shape();
  shape.moveTo(-0.27, 0);
  shape.lineTo(-0.29, 0.4).lineTo(-0.47, 0.44).lineTo(-0.47, 0.64).lineTo(-0.28, 0.68);
  shape.quadraticCurveTo(-0.44, 0.86, -0.37, 1.1);
  shape.quadraticCurveTo(-0.25, 1.36, 0.02, 1.35);
  shape.quadraticCurveTo(0.36, 1.33, 0.39, 1.02);
  shape.quadraticCurveTo(0.4, 0.82, 0.27, 0.7);
  shape.lineTo(0.34, 0.5).lineTo(0.28, 0).closePath();
  return shape;
}

/** Desenhado à mão, com pincel grosso, por alguém com pressa. */
function drawing() {
  const canvas = document.createElement('canvas');
  const scale = 400;
  canvas.width = WIDTH * scale;
  canvas.height = HEIGHT * scale;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#d9ad6c';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  // daqui em diante, as mesmas medidas do contorno: x no meio, y para cima
  pen.setTransform(scale, 0, 0, -scale, canvas.width / 2, canvas.height);
  pen.lineJoin = pen.lineCap = 'round';
  const ink = '#33231a';
  const fill = (path: string, color: string, width = 0.018) => {
    const shape = new Path2D(path);
    pen.fillStyle = color;
    pen.fill(shape);
    pen.strokeStyle = ink;
    pen.lineWidth = width;
    pen.stroke(shape);
  };
  const disc = (x: number, y: number, radius: number, color: string) => {
    pen.beginPath();
    pen.arc(x, y, radius, 0, Math.PI * 2);
    pen.fillStyle = color;
    pen.fill();
    pen.strokeStyle = ink;
    pen.lineWidth = 0.016;
    pen.stroke();
  };
  fill('M-.22 .05L-.24 .6L.22 .66L.28 .48L.23 .05Z', '#8a5a34');
  fill('M-.44 .47L-.24 .44L-.24 .62L-.44 .61Z', '#9fb78a');
  // o alvo na barriga
  disc(0, 0.33, 0.15, '#fff6da');
  disc(0, 0.33, 0.095, '#dc473d');
  disc(0, 0.33, 0.04, '#fff6da');
  fill(
    'M-.34 1.08C-.3 1.3 .3 1.38 .35 1.02C.36 .8 .2 .7 0 .7C-.22 .7 -.38 .84 -.34 1.08Z',
    '#9fb78a',
  );
  disc(-0.15, 1.04, 0.11, '#fffbe6');
  disc(0.15, 1.06, 0.085, '#fffbe6');
  disc(-0.18, 1.03, 0.022, ink);
  disc(0.12, 1.06, 0.022, ink);
  fill('M-.2 .85L-.1 .88L0 .84L.1 .88L.2 .86L.18 .77L-.16 .76Z', '#6b2f2a');
  fill('M-.1 .87L-.03 .85L-.05 .8L-.1 .81Z', '#fff6da', 0.01);
  pen.stroke(new Path2D('M-.12 1.3L-.16 1.34M0 1.3L0 1.345M.12 1.28L.16 1.32'));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Zumbi de papelão sobre rodinhas: o alvo de treino das plantas do almanaque. */
export class CardboardZombie {
  readonly root = new Group();
  /** O recorte, que tomba pela base. */
  private readonly board = new Group();
  private readonly wheels: Group[] = [];
  private tilt = 0;
  private swing = 0;
  private downFor = 0;
  private goal: number;
  private ice: IceBlock | null = null;
  private frozen = 0;

  constructor(private readonly home: number) {
    const shape = outline();
    const card = new ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false });
    const front = new ShapeGeometry(shape, 12).translate(0, 0, 0.053);
    const { position, uv } = front.attributes;
    for (let i = 0; i < position.count; i++) {
      uv.setXY(i, position.getX(i) / WIDTH + 0.5, position.getY(i) / HEIGHT);
    }
    const thin = { ink: THIN_INK };
    this.board.add(
      cartoonMesh(card, characterToon({ color: '#b98a4c' }), thin),
      new Mesh(front, characterToon({ map: drawing() })),
    );
    this.board.position.y = LIFT;
    // de meio lado: olha para a planta sem dar as costas para quem vê
    const turned = new Group().add(this.board);
    turned.rotation.y = -0.45;
    const plank = new BoxGeometry(0.78, 0.07, 0.34);
    turned.add(
      cartoonMesh(plank.translate(0, 0.14, 0.02), characterToon({ color: '#9a6236' }), thin),
    );
    const wheel = new CylinderGeometry(0.09, 0.09, 0.05, 16).rotateX(Math.PI / 2);
    const red = characterToon({ color: '#dc473d' });
    for (const x of [-0.27, 0.27]) {
      for (const z of [-0.15, 0.2]) {
        const mesh = cartoonMesh(wheel.clone(), red, thin);
        mesh.position.set(x, 0.09, z);
        this.wheels.push(mesh);
        turned.add(mesh);
      }
    }
    this.root.add(turned);
    this.root.position.x = this.goal = home;
  }

  get x() {
    return this.root.position.x;
  }

  /** Anda sobre as rodinhas até o lugar; sem lugar, volta para casa. */
  roll(x = this.home) {
    this.goal = x;
  }

  /** Um tiro balança; uma explosão ou uma mordida derruba. */
  hit(hard = false) {
    this.swing -= hard ? 9 : 3.4;
    if (hard) this.downFor = DOWN_TIME;
  }

  /** Fica preso no gelo por alguns segundos. */
  freeze(seconds: number) {
    this.frozen = seconds;
    this.ice?.object.removeFromParent();
    this.root.add((this.ice = new IceBlock(ICE_RADIUS)).object);
  }

  /** Devolve `true` no instante em que o gelo quebra. */
  update(dt: number) {
    if (this.ice) {
      this.frozen -= dt;
      this.ice.update(dt, this.frozen);
      if (this.frozen > 0) return false;
      this.ice.object.removeFromParent();
      this.ice = null;
      this.swing += 2.5;
      return true;
    }
    const before = this.x;
    this.root.position.x = damp(before, this.goal, 5.5, dt);
    const rolled = (this.x - before) / 0.09;
    for (const wheel of this.wheels) wheel.rotation.z -= rolled;
    this.downFor = Math.max(0, this.downFor - dt);
    const rest = this.downFor > 0 ? -DOWN : 0;
    // uma mola: passa do ponto, volta e assenta
    this.swing += ((rest - this.tilt) * 95 - this.swing * 5.5) * dt;
    this.tilt = Math.max(-DOWN, Math.min(0.7, this.tilt + this.swing * dt));
    this.board.rotation.z = this.tilt + (this.x - before) * 1.6;
    return false;
  }
}
