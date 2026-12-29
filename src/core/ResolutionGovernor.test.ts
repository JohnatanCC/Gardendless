import { describe, expect, it } from 'vitest';
import { ResolutionGovernor } from './ResolutionGovernor';

/** Roda alguns segundos a uma velocidade que pode depender da escala. */
function play(governor: ResolutionGovernor, seconds: number, fpsAt: (scale: number) => number) {
  for (let time = 0; time < seconds;) {
    const dt = 1 / fpsAt(governor.scale);
    governor.frame(dt);
    time += dt;
  }
}

describe('nitidez automática', () => {
  it('não mexe em quem roda bem', () => {
    const governor = new ResolutionGovernor();
    play(governor, 30, () => 60);
    expect(governor.scale).toBe(1);
  });

  it('desce só até o jogo ficar fluido', () => {
    const governor = new ResolutionGovernor();
    play(governor, 60, (scale) => Math.min(60, 42 / scale ** 2));
    expect(governor.scale).toBe(0.85);
  });

  it('volta à nitidez cheia quando descer não ajuda', () => {
    const governor = new ResolutionGovernor();
    play(governor, 60, () => 30);
    expect(governor.scale).toBe(1);
  });

  it('ignora um engasgo passageiro e a aba escondida', () => {
    const governor = new ResolutionGovernor();
    play(governor, 1.6, () => 20);
    governor.frame(40);
    play(governor, 20, () => 60);
    expect(governor.scale).toBe(1);
  });
});
