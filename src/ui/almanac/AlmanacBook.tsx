import { useEffect, useRef, type ReactNode } from 'react';
import { stage } from '@/core/stage';
import { PLANT_PAGES, trickLabel, ZOMBIE_PAGES, type AlmanacPageText } from '@/content/almanac';
import { plantMeters, zombieMeters, type Meter } from '@/content/almanac/meters';
import { FAMILIES } from '@/content/families';
import { getSpecies, PLANTS } from '@/content/plants';
import { getZombie, ZOMBIES } from '@/content/zombies';
import type { HitResult } from '@/domain/battle/training';
import { useAlmanac, type AlmanacPage } from '@/state/almanacStore';
import { useGame } from '@/state/gameStore';
import { openAlmanac } from '@/state/places';
import { PlantCard } from '../PlantCard';
import { SpeechBubble } from '../SpeechBubble';
import { WoodButton } from '../WoodButton';
import './almanac.css';

const TABS: { page: AlmanacPage; label: string }[] = [
  { page: 'plants', label: 'Plantas' },
  { page: 'zombies', label: 'Zumbis' },
];
const NIGHT_COLORS = ['#8f86c9', '#3c3567'] as const;
const noHover = () => undefined;

/** O recado depois de cada tiro. Um tiro comum não precisa de explicação. */
const TRAINING: Partial<Record<HitResult, string>> = {
  blocked: 'A porta segurou a ervilha! E um espinho?',
  missed: 'Passou por baixo! Ele está voando.',
  popped: 'Ploc! Lá se foi o balão.',
  died: 'Calma, ele já levanta de novo…',
};

/** O almanaque aberto: a estante embaixo, a página ao lado e o personagem vivo no meio. */
export function AlmanacBook({ page }: { page: AlmanacPage }) {
  const { step } = useAlmanac.getState();
  const soundOn = useGame((state) => state.soundOn);
  const toggleSound = useGame((state) => state.toggleSound);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') openAlmanac(null);
      else if (event.key === 'ArrowRight') step(1);
      else if (event.key === 'ArrowLeft') step(-1);
      else return;
      event.preventDefault();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [step]);

  return (
    <section className={`almanac almanac--${page}`} aria-label="Almanaque">
      <header className="almanac__top">
        <WoodButton small name="Voltar" theme="paper" icon="back" onClick={() => openAlmanac(null)}>
          Voltar
        </WoodButton>
        <div className="almanac__tabs" role="group" aria-label="Partes do almanaque">
          {TABS.map((tab) => (
            <WoodButton
              key={tab.page}
              small
              name={tab.label}
              theme={page === tab.page ? 'green' : 'paper'}
              aria-pressed={page === tab.page}
              onClick={() => openAlmanac(tab.page)}
            >
              {tab.label}
            </WoodButton>
          ))}
        </div>
        <WoodButton
          small
          name="Som"
          theme="paper"
          icon={soundOn ? 'soundOn' : 'soundOff'}
          aria-label={soundOn ? 'Desligar o som' : 'Ligar o som'}
          onClick={toggleSound}
        />
      </header>
      <Window page={page} />
      <Shelf page={page} />
      {page === 'plants' ? <PlantPage /> : <ZombiePage />}
      <SpeechBubble />
    </section>
  );
}

/** O espaço livre onde o personagem aparece. Mede a si mesmo para a câmera se ajustar. */
function Window({ page }: { page: AlmanacPage }) {
  const element = useRef<HTMLDivElement>(null);
  const training = useAlmanac((state) => state.training);
  useEffect(() => {
    const measure = () => {
      const { x, y, width, height } = element.current!.getBoundingClientRect();
      useAlmanac.getState().setSpace({ x: x - stage().left, y, width, height });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element.current!);
    addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      removeEventListener('resize', measure);
    };
  }, []);
  useEffect(() => {
    if (!training) return;
    const timer = setTimeout(() => useAlmanac.getState().report(null), 2600);
    return () => clearTimeout(timer);
  }, [training]);
  const message = training && TRAINING[training];
  return (
    <div className="almanac__window" ref={element}>
      <p className="almanac__hint">
        {message ??
          (page === 'plants'
            ? 'Arraste para girar · clique para fazer carinho'
            : 'Arraste para girar · clique para atirar')}
      </p>
    </div>
  );
}

/** Todos os personagens da parte aberta. */
function Shelf({ page }: { page: AlmanacPage }) {
  const chosen = useAlmanac((state) => (page === 'plants' ? state.plantId : state.zombieId));
  const portraits = useGame((state) => state.portraits);
  const { choose, step } = useAlmanac.getState();
  const list = useRef<HTMLDivElement>(null);
  const items =
    page === 'plants'
      ? PLANTS.map(({ id, name, family }) => ({ id, name, colors: FAMILIES[family].colors }))
      : ZOMBIES.map(({ id, name }) => ({ id, name, colors: NIGHT_COLORS }));

  // quem chega pelas setas também aparece na estante
  useEffect(() => {
    const card = list.current?.querySelector('[aria-pressed="true"]');
    card?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [chosen]);

  return (
    <nav className="almanac__shelf" aria-label={page === 'plants' ? 'Plantas' : 'Zumbis'}>
      <WoodButton
        small
        name="Anterior"
        theme="paper"
        icon="back"
        aria-label="Anterior"
        onClick={() => step(-1)}
      />
      <div className="almanac__cards" ref={list}>
        {items.map(({ id, name, colors }, i) => (
          <PlantCard
            key={id}
            name={name}
            number={i + 1}
            colors={colors}
            portrait={portraits[id]}
            selected={id === chosen}
            onSelect={() => choose(id)}
            onHover={noHover}
          />
        ))}
      </div>
      <WoodButton
        small
        name="Próximo"
        theme="paper"
        icon="next"
        aria-label="Próximo"
        onClick={() => step(1)}
      />
    </nav>
  );
}

function PlantPage() {
  const plantId = useAlmanac((state) => state.plantId);
  const show = useAlmanac((state) => state.plantShow);
  const species = getSpecies(plantId);
  const { cost, recharge, burrow } = species.battle;
  return (
    <Page
      key={plantId}
      number={PLANTS.indexOf(species) + 1}
      name={species.name}
      text={PLANT_PAGES[plantId]}
      about={species.about}
      meters={plantMeters(species)}
      facts={[
        ['Custa', `${cost} de sol`],
        ['Recarrega em', `${String(recharge).replace('.', ',')} s`],
      ]}
    >
      <WoodButton name="Ataque" theme="orange" icon="attack" onClick={() => show?.act()}>
        {species.attackLabel}
      </WoodButton>
      {burrow && (
        <WoodButton name="Enterrar" theme="wood" icon="thorn" onClick={() => show?.burrow()}>
          Enterrar
        </WoodButton>
      )}
    </Page>
  );
}

function ZombiePage() {
  const zombieId = useAlmanac((state) => state.zombieId);
  const show = useAlmanac((state) => state.zombieShow);
  const stats = getZombie(zombieId);
  return (
    <Page
      key={zombieId}
      number={ZOMBIES.indexOf(stats) + 1}
      name={stats.name}
      text={ZOMBIE_PAGES[zombieId]}
      meters={zombieMeters(stats)}
      facts={[['Aguenta', `${stats.health} de dano`]]}
    >
      <WoodButton name="Truque" theme="orange" icon="attack" onClick={() => show?.trick()}>
        {trickLabel(stats)}
      </WoodButton>
      <WoodButton name="Ervilha" theme="green" icon="pea" onClick={() => show?.shoot('pea')}>
        Ervilha
      </WoodButton>
      <WoodButton name="Espinho" theme="red" icon="thorn" onClick={() => show?.shoot('thorn')}>
        Espinho
      </WoodButton>
    </Page>
  );
}

interface PageProps {
  number: number;
  name: string;
  text: AlmanacPageText;
  /** O que ela faz na fase, sem brincadeira. */
  about?: string;
  meters: readonly Meter[];
  facts: readonly (readonly [label: string, value: string])[];
  /** Os botões que mexem com o personagem. */
  children: ReactNode;
}

/** Uma folha do caderno de campo. */
function Page({ number, name, text, about, meters, facts, children }: PageProps) {
  return (
    <article className="sheet-page" aria-live="polite">
      <div className="sheet-page__paper">
        <p className="sheet-page__number">Nº {number}</p>
        <h1>{name}</h1>
        <p className="sheet-page__nickname">{text.nickname}</p>
        <dl className="sheet-page__meters">
          {meters.map(({ label, level }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd aria-label={`${level} de 5`}>
                {Array.from({ length: 5 }, (_, i) => (
                  <i key={i} className={i < level ? 'is-full' : ''} />
                ))}
              </dd>
            </div>
          ))}
        </dl>
        <dl className="sheet-page__facts">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {about && <p className="sheet-page__about">{about}</p>}
        <p className="sheet-page__story">{text.story}</p>
        <p className="sheet-page__tip">
          <strong>Dica:</strong> {text.tip}
        </p>
      </div>
      <div className="sheet-page__buttons">{children}</div>
    </article>
  );
}
