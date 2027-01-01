import { create } from 'zustand';

/** Milissegundos até a cortina cobrir a tela e até ela sair da frente. */
export const COVER = 420;
export const REVEAL = 480;

interface Trip {
  label: string;
  /** Cortina de noite, para os lugares dos zumbis. */
  night?: boolean;
  /** Troca o lugar. Só roda com a tela já coberta. */
  go(): void;
}

interface TravelState {
  /**
   * `covered` é o lugar novo se montando por trás da cortina. O jogo abre assim: quem cobre a primeira
   * vez é a tela de carregamento.
   */
  phase: 'open' | 'covering' | 'covered' | 'revealing';
  label: string;
  night: boolean;
  travel(trip: Trip): void;
  /** O lugar novo está pronto: abre a cortina. */
  arrive(): void;
}

/** A ida de um lugar do jogo para outro, sempre por trás de uma cortina. */
export const useTravel = create<TravelState>()((set, get) => ({
  phase: 'covered',
  label: '',
  night: false,

  travel({ label, night = false, go }) {
    // um segundo clique no meio do caminho não conta
    if (get().phase !== 'open') return;
    set({ phase: 'covering', label, night });
    setTimeout(() => {
      go();
      set({ phase: 'covered' });
    }, COVER);
  },
  arrive() {
    if (get().phase !== 'covered') return;
    set({ phase: 'revealing' });
    setTimeout(() => set({ phase: 'open' }), REVEAL);
  },
}));

/** O tempo do jogo só corre com a tela à mostra. */
export const useIsShown = () => useTravel(({ phase }) => phase === 'open' || phase === 'revealing');
