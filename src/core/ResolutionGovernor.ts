const LEVELS = [1, 0.85, 0.7, 0.6];
/** Abaixo disto o jogo parece engasgar. */
const SLOW_FPS = 52;
const WINDOW = 1.5;
/** Janelas lentas seguidas até agir, para não reagir a um engasgo passageiro. */
const PATIENCE = 2;
/** Ganho mínimo que justifica a imagem menos nítida. */
const WORTH_IT = 1.1;

/**
 * Escolhe a nitidez da cena conforme a máquina aguenta. Só desce, para a imagem não ficar
 * oscilando. O ganho de um degrau pode não aparecer, porque a tela só troca de quadro em
 * intervalos fixos; por isso ele só desiste, e volta à nitidez cheia, se nem o último ajudar.
 */
export class ResolutionGovernor {
  private level = 0;
  private frames = 0;
  private seconds = 0;
  private slowWindows = 0;
  private fpsAtFull = 0;
  private settled = false;

  get scale() {
    return LEVELS[this.level];
  }

  /** Conta um quadro. Devolve `true` quando a escala mudou. */
  frame(dt: number): boolean {
    // aba escondida ou carregamento: não diz nada sobre a velocidade do jogo
    if (this.settled || dt > 0.5) return false;
    this.frames++;
    this.seconds += dt;
    if (this.seconds < WINDOW) return false;
    const fps = this.frames / this.seconds;
    this.frames = this.seconds = 0;
    return this.judge(fps);
  }

  private judge(fps: number): boolean {
    this.slowWindows = fps < SLOW_FPS ? this.slowWindows + 1 : 0;
    if (this.slowWindows < PATIENCE) return false;
    this.slowWindows = 0;
    if (this.level === 0) this.fpsAtFull = fps;
    if (this.level < LEVELS.length - 1) {
      this.level++;
      return true;
    }
    this.settled = true;
    if (fps >= this.fpsAtFull * WORTH_IT) return false;
    this.level = 0;
    return true;
  }
}
