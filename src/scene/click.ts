import type { ThreeEvent } from '@react-three/fiber';

/** Até quantos pixels o ponteiro pode andar e ainda contar como clique, e não como arrastar. */
export const CLICK_SLACK = 6;

export const isClick = (event: ThreeEvent<MouseEvent>) => event.delta <= CLICK_SLACK;
