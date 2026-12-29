import { DataTexture, FloatType, RedFormat, Vector3 } from 'three';
import type { Cell, Grid } from '@/domain/types';

/** Mapa de onde há planta, lido pelo shader da grama. Um ponto por quadrado do jardim. */
export class PlantedMask {
  readonly texture: DataTexture;
  /** Colunas, fileiras e lado do quadrado. */
  readonly gridVector: Vector3;
  private readonly radii: Float32Array<ArrayBuffer>;

  constructor(private readonly grid: Grid) {
    this.radii = new Float32Array(grid.cols * grid.rows);
    this.texture = new DataTexture(this.radii, grid.cols, grid.rows, RedFormat, FloatType);
    this.gridVector = new Vector3(grid.cols, grid.rows, grid.tile);
    this.texture.needsUpdate = true;
  }

  /** `radius` é o tamanho do monte de terra da planta; zero devolve a grama. */
  set({ col, row }: Cell, radius: number) {
    this.radii[row * this.grid.cols + col] = radius;
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}
