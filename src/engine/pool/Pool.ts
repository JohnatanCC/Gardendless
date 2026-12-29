import { Group, Mesh, ShapeGeometry, Vector2, Vector3, Vector4 } from 'three';
import { createRandom, dice } from '@/core/random';
import { gridDepth, gridWidth } from '@/domain/grid';
import type { GardenMap } from '@/domain/types';
import type { Frame, Uniform } from '../frame';
import { createBasin, createLilies, createRim, WALL_INSET, type Lily } from './poolParts';
import { PoolShape } from './PoolShape';
import { createWaterMaterial } from './waterMaterial';

const MAX_RIPPLES = 6;
/** Quantas plantas podem ter aro de espuma ao mesmo tempo. */
const MAX_FLOATERS = 8;

/** Toda a água de um cenário. Aceita qualquer desenho de quadrados, até nenhum. */
export class Pool {
  readonly object = new Group();
  /** Altura da superfície. */
  readonly level = -0.03;
  /** Meio da piscina, para a câmera. `null` quando o cenário não tem água. */
  readonly center: Vector3 | null;
  private readonly shape: PoolShape;
  private readonly lilies: Lily[] = [];
  private readonly ripples = Array.from({ length: MAX_RIPPLES }, () => new Vector4(0, 0, 99, 1));
  private readonly floaters = Array.from({ length: MAX_FLOATERS }, () => new Vector4(0, 0, 0.4, 0));
  private readonly floaterOwners: (string | null)[] = Array(MAX_FLOATERS).fill(null);
  private nextRipple = 0;
  private nextLilyRipple = 1.5;

  constructor({ grid, water }: GardenMap, time: Uniform<number>, seed = 23) {
    this.shape = new PoolShape(grid, water);
    if (!water.length) {
      this.center = null;
      return;
    }
    const average = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
    this.center = new Vector3(
      average(water.map(({ col }) => this.shape.cornerX(col + 0.5))),
      0,
      average(water.map(({ row }) => this.shape.cornerZ(row + 0.5))),
    );

    const random = createRandom(seed);
    const surface = new ShapeGeometry(this.shape.surfaces(WALL_INSET));
    surface.rotateX(-Math.PI / 2).translate(0, this.level, 0);
    const waterMesh = new Mesh(
      surface,
      createWaterMaterial({
        time,
        edgeDistance: this.shape.edgeDistanceTexture(),
        size: new Vector2(gridWidth(grid), gridDepth(grid)),
        ripples: this.ripples,
        floaters: this.floaters,
      }),
    );
    waterMesh.renderOrder = 2;
    this.lilies = createLilies(this.shape, random);
    this.object.add(
      createBasin(this.shape),
      createRim(this.shape, random),
      waterMesh,
      ...this.lilies.map((lily) => lily.object),
    );
  }

  contains = (x: number, z: number) => this.shape.contains(x, z);

  /** Recortes para o chão do cenário. */
  holes = (inset: number) => this.shape.holes(inset);

  /** Solta uma ondinha que se espalha a partir do ponto. */
  ripple(x: number, z: number, strength = 1) {
    this.ripples[this.nextRipple].set(x, z, 0, strength);
    this.nextRipple = (this.nextRipple + 1) % MAX_RIPPLES;
  }

  /** Aro de espuma de quem está boiando. `presence` vai de 0 a 1 e serve para aparecer aos poucos. */
  setFloater(ownerId: string, x: number, z: number, radius: number, presence: number) {
    let slot = this.floaterOwners.indexOf(ownerId);
    if (slot < 0 && presence > 0.01) slot = this.floaterOwners.indexOf(null);
    if (slot < 0) return;
    this.floaterOwners[slot] = presence > 0.01 ? ownerId : null;
    this.floaters[slot].set(x, z, radius, presence);
  }

  update({ dt, time }: Frame) {
    for (const ripple of this.ripples) ripple.z += dt;
    if (!this.lilies.length) return;
    this.nextLilyRipple -= dt;
    if (this.nextLilyRipple < 0) {
      const { object } = dice.pick(this.lilies);
      this.ripple(object.position.x, object.position.z, 0.55);
      this.nextLilyRipple = dice.range(2.4, 4.9);
    }
    for (const { object, x, z, phase, spin } of this.lilies) {
      object.position.set(
        x + Math.sin(time * 0.45 + phase) * 0.02,
        this.level - 0.012 + Math.sin(time * 1.5 + phase) * 0.007,
        z + Math.cos(time * 0.38 + phase) * 0.02,
      );
      object.rotation.x = Math.sin(time * 1.2 + phase) * 0.05;
      object.rotation.y += spin * dt;
      object.rotation.z = Math.cos(time * 1.05 + phase) * 0.05;
    }
  }
}
