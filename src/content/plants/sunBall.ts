import {
  CanvasTexture,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  type Texture,
} from 'three';
import { TAU } from '@/core/math';
import type { Uniform } from '@/engine/frame';
import { bare, rounded, withSmoothNormals } from '@/engine/render/cartoonMesh';
import { createInk } from '@/engine/render/ink';

function drawTexture(draw: (pen: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const pen = canvas.getContext('2d')!;
  pen.translate(128, 128);
  draw(pen);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const once = <T>(create: () => T) => {
  let value: T | undefined;
  return () => (value ??= create());
};

/** Disco de luz macia. */
export const glowTexture = once(() =>
  drawTexture((pen) => {
    const gradient = pen.createRadialGradient(0, 0, 0, 0, 0, 128);
    gradient.addColorStop(0, 'rgba(255,250,205,1)');
    gradient.addColorStop(0.28, 'rgba(255,226,110,.75)');
    gradient.addColorStop(0.6, 'rgba(255,190,50,.26)');
    gradient.addColorStop(1, 'rgba(255,170,30,0)');
    pen.fillStyle = gradient;
    pen.fillRect(-128, -128, 256, 256);
  }),
);

/** Raios de sol em volta de um ponto. */
export const raysTexture = once(() =>
  drawTexture((pen) => {
    for (let i = 0; i < 10; i++) {
      pen.rotate(TAU / 10);
      const length = i % 2 ? 120 : 88;
      const width = i % 2 ? 17 : 13;
      const gradient = pen.createLinearGradient(0, 0, length, 0);
      gradient.addColorStop(0, 'rgba(255,247,190,1)');
      gradient.addColorStop(0.55, 'rgba(255,216,80,.95)');
      gradient.addColorStop(1, 'rgba(255,180,40,0)');
      pen.fillStyle = gradient;
      pen.beginPath();
      pen.moveTo(14, -width * 0.6);
      pen.quadraticCurveTo(length * 0.5, -width * 0.55, length, 0);
      pen.quadraticCurveTo(length * 0.5, width * 0.55, 14, width * 0.6);
      pen.fill();
    }
  }),
);

export const lightSprite = (map: Texture, order: number) => {
  const sprite = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false }));
  sprite.renderOrder = order;
  return sprite;
};

/** Cores das faíscas, da mais clara para a mais escura. */
export const SPARKS = ['#fff6b8', '#ffe25a', '#ffc02e', '#ff9a1f'].map(
  (color) => new MeshBasicMaterial({ color }),
);

const ballGeometry = once(() => withSmoothNormals(rounded(bare(new IcosahedronGeometry(1, 4)))));
const ballInk = once(() => createInk(0.003, '#b04a08'));

const createBallMaterial = (time: Uniform<number>) =>
  new ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: `
      varying vec3 vNormal2, vView, vLocal;
      void main(){
        vLocal = position; vec4 m = modelViewMatrix * vec4(position, 1.);
        vNormal2 = normalize(normalMatrix * normal); vView = normalize(-m.xyz);
        gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: `
      varying vec3 vNormal2, vView, vLocal; uniform float uTime;
      void main(){
        float a = atan(vLocal.y, vLocal.x);
        float k = dot(normalize(vNormal2), normalize(vView))
          + .07 * sin(a * 5. + uTime * 9. + vLocal.z * 4.) + .05 * sin(a * 3. - uTime * 7.);
        vec3 c = vec3(1., .52, .08);
        c = mix(c, vec3(1., .76, .16), smoothstep(.36, .40, k));
        c = mix(c, vec3(1., .92, .42), smoothstep(.62, .66, k));
        c = mix(c, vec3(1., .995, .86), smoothstep(.84, .88, k));
        gl_FragColor = vec4(pow(c, vec3(2.2)), 1.);
        #include <colorspace_fragment>
      }`,
  });

/** A bola de energia solar, com halo e raios. */
export class SunBall {
  readonly object = new Group();
  private readonly rays = lightSprite(raysTexture(), 5);

  constructor(time: Uniform<number>) {
    const halo = lightSprite(glowTexture(), 5);
    halo.scale.setScalar(5.2);
    this.rays.scale.setScalar(4.6);
    this.object.add(
      halo,
      this.rays,
      new Mesh(ballGeometry(), createBallMaterial(time)),
      new Mesh(ballGeometry(), ballInk()),
    );
  }

  spinRays(angle: number) {
    this.rays.material.rotation = angle;
  }
}
