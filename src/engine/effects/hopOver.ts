import type { PlantActor } from '../actors/PlantActor';

/** Quanto sobe para passar por cima de uma amiga. */
const HOP_HEIGHT = 0.8;

/** Altura a mais de um tiro reto em `x`, para ele pular as amigas que estão na frente de `owner`. */
export function hopOver(owner: PlantActor, x: number) {
  let hop = 0;
  for (const friend of owner.world.readyActors) {
    const isAhead = friend.position.x > owner.position.x && friend.cell.row === owner.cell.row;
    if (friend === owner || !isAhead) continue;
    hop = Math.max(hop, Math.exp(-(((x - friend.position.x) / 0.72) ** 4)) * HOP_HEIGHT);
  }
  return hop;
}
