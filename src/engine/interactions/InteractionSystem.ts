import { dice } from '@/core/random';
import { areNeighbours } from '@/domain/grid';
import type { Cell, PlantTrait } from '@/domain/types';

/** O mínimo que o sistema precisa saber de uma planta para decidir se ela pode interagir. */
export interface Participant {
  readonly id: string;
  readonly cell: Cell;
  readonly isIdle: boolean;
  readonly species: { readonly traits: readonly PlantTrait[] };
}

/** Uma interação acontecendo. */
export interface InteractionRun {
  /** Devolve `false` quando terminar. */
  update(dt: number): boolean;
  /** Sempre chamado no fim, tenha terminado ou sido interrompida. Deve limpar tudo. */
  stop(): void;
}

/** Uma cena entre duas plantas vizinhas, descrita por família e não por espécie. */
export interface InteractionDefinition<Plant extends Participant = Participant> {
  id: string;
  /** Família de quem começa. */
  initiator: PlantTrait;
  /** Família de quem recebe. */
  partner: PlantTrait;
  /** Descanso sorteado entre uma vez e outra, em segundos. */
  rest: readonly [min: number, max: number];
  begin(initiator: Plant, partner: Plant): InteractionRun;
}

/** As duas precisam estar paradas juntas por este tempo antes de começar. */
const SETTLE_TIME = 1.8;
const AFTER_INTERRUPTION = 4;

interface ActiveRun<Plant> {
  key: string;
  plants: readonly [Plant, Plant];
  rest: readonly [number, number];
  run: InteractionRun;
}

/** Junta vizinhas que combinam, uma cena por planta de cada vez, e interrompe se algo mudar. */
export class InteractionSystem<Plant extends Participant> {
  private active: ActiveRun<Plant>[] = [];
  private readonly waits = new Map<string, number>();

  constructor(private readonly definitions: readonly InteractionDefinition<Plant>[]) {}

  update(dt: number, plants: readonly Plant[]) {
    this.advance(dt, plants);
    for (const definition of this.definitions) {
      for (const initiator of plants) {
        if (!initiator.species.traits.includes(definition.initiator)) continue;
        for (const partner of plants) {
          if (partner === initiator || !partner.species.traits.includes(definition.partner))
            continue;
          this.consider(dt, definition, initiator, partner);
        }
      }
    }
  }

  isBusy = (plant: Plant) => this.active.some(({ plants }) => plants.includes(plant));

  stopAll() {
    this.active.forEach(({ run }) => run.stop());
    this.active = [];
    this.waits.clear();
  }

  private advance(dt: number, present: readonly Plant[]) {
    this.active = this.active.filter(({ key, plants, rest, run }) => {
      const [a, b] = plants;
      const possible = present.includes(a) && present.includes(b) && canInteract(a, b);
      if (possible && run.update(dt)) return true;
      run.stop();
      this.waits.set(key, possible ? dice.range(...rest) : AFTER_INTERRUPTION);
      return false;
    });
  }

  private consider(
    dt: number,
    { id, rest, begin }: InteractionDefinition<Plant>,
    initiator: Plant,
    partner: Plant,
  ) {
    const key = `${id}:${initiator.id}:${partner.id}`;
    if (!areNeighbours(initiator.cell, partner.cell)) {
      this.waits.delete(key);
      return;
    }
    if (this.isBusy(initiator) || this.isBusy(partner)) return;
    const wait = this.waits.get(key) ?? SETTLE_TIME;
    if (!canInteract(initiator, partner)) {
      this.waits.set(key, Math.max(wait, SETTLE_TIME));
      return;
    }
    if (wait > dt) {
      this.waits.set(key, wait - dt);
      return;
    }
    this.waits.delete(key);
    this.active.push({ key, plants: [initiator, partner], rest, run: begin(initiator, partner) });
  }
}

const canInteract = (a: Participant, b: Participant) =>
  a.isIdle && b.isIdle && areNeighbours(a.cell, b.cell);
