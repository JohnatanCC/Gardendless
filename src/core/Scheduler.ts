/** Agenda no tempo do jogo: respeita a câmera lenta e para junto quando o jogo para. */
export class Scheduler {
  private tasks: { due: number; run: () => void }[] = [];
  private now = 0;

  after(seconds: number, run: () => void) {
    this.tasks.push({ due: this.now + seconds, run });
  }

  update(dt: number) {
    this.now += dt;
    const ready = this.tasks.filter((task) => task.due <= this.now);
    if (!ready.length) return;
    this.tasks = this.tasks.filter((task) => task.due > this.now);
    ready.sort((a, b) => a.due - b.due).forEach((task) => task.run());
  }

  clear() {
    this.tasks = [];
  }
}
