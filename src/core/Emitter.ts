type Listener<T> = (payload: T) => void;

/** Canal de avisos com tipos. O motor avisa, e quem quiser (React, som, save) escuta. */
export class Emitter<Events extends object> {
  private readonly listeners = new Map<keyof Events, Set<Listener<never>>>();

  /** Começa a escutar e devolve a função que para. */
  on<K extends keyof Events>(event: K, listener: Listener<Events[K]>): () => void {
    let group = this.listeners.get(event);
    if (!group) this.listeners.set(event, (group = new Set()));
    group.add(listener as Listener<never>);
    return () => group.delete(listener as Listener<never>);
  }

  emit<K extends keyof Events>(event: K, payload: Events[K]) {
    this.listeners.get(event)?.forEach((listener) => (listener as Listener<Events[K]>)(payload));
  }
}
