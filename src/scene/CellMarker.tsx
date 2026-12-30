import { useMemo } from 'react';
import { Path, Shape, ShapeGeometry } from 'three';
import { cellCenter } from '@/domain/grid';
import type { Cell } from '@/domain/types';
import { useScenario } from '@/state/gameStore';

function roundedSquare(half: number, corner: number) {
  const square = new Shape();
  square.moveTo(-half + corner, -half);
  square.lineTo(half - corner, -half).quadraticCurveTo(half, -half, half, -half + corner);
  square.lineTo(half, half - corner).quadraticCurveTo(half, half, half - corner, half);
  square.lineTo(-half + corner, half).quadraticCurveTo(-half, half, -half, half - corner);
  square.lineTo(-half, -half + corner).quadraticCurveTo(-half, -half, -half + corner, -half);
  return square;
}

/** Quadrado destacado: branco onde dá para plantar, vermelho onde a planta recusa. */
export function CellMarker({ cell, refused }: { cell: Cell; refused: boolean }) {
  const { grid } = useScenario();
  const { x, z } = cellCenter(grid, cell);
  const [fill, border] = useMemo(() => {
    const square = roundedSquare(grid.tile / 2 - 0.05, 0.16);
    const frame = square.clone();
    frame.holes.push(
      new Path(square.getPoints(8).map((point) => point.clone().multiplyScalar(0.93))),
    );
    return [new ShapeGeometry(square, 8), new ShapeGeometry(frame, 8)];
  }, [grid]);
  const color = refused ? '#ff5a4a' : '#ffffff';
  return (
    <group position={[x, 0.125, z]} rotation-x={-Math.PI / 2}>
      <mesh geometry={fill} renderOrder={4}>
        <meshBasicMaterial transparent depthWrite={false} opacity={0.2} color={color} />
      </mesh>
      <mesh geometry={border} renderOrder={4}>
        <meshBasicMaterial transparent depthWrite={false} opacity={0.95} color={color} />
      </mesh>
    </group>
  );
}
