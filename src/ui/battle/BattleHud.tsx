import { useRef, type CSSProperties } from 'react';
import { levelAfter } from '@/content/levels';
import type { Battle } from '@/domain/battle/Battle';
import { useBattle } from '@/state/battleStore';
import { useGame } from '@/state/gameStore';
import { playLevel } from '@/state/playLevel';
import { useWorldEvent } from '@/state/worldContext';
import { WoodButton } from '../WoodButton';
import { HeldCard } from './HeldCard';
import { Opening } from './Opening';
import { Panel } from './Panel';
import { BeltBar } from './BeltBar';
import { BossBar } from './BossBar';
import { SeedBar } from './SeedBar';
import { SeedChooser } from './SeedChooser';
import { SunLayer } from './SunLayer';
import './battle.css';

/** Tudo o que fica por cima do gramado durante uma fase. */
export function BattleHud({ battle }: { battle: Battle }) {
  const { paused, status, hugeWaves, lastWave, card, digging, plants, loadFailed } = useBattle();
  const playing = status === 'playing' && !loadFailed;
  const choosing = status === 'choosing';
  const isFirstMove = playing && !plants.length && battle.time < 20;
  return (
    <>
      <SunLayer battle={battle} />
      {playing && <Opening battle={battle} />}
      {playing && card && !paused && <HeldCard speciesId={card} />}
      {battle.level.conveyor ? (
        <BeltBar battle={battle} />
      ) : (
        !choosing && <SeedBar battle={battle} />
      )}
      {!choosing && <BattleMenu />}
      {!choosing && <Progress battle={battle} />}
      {!choosing && <BossBar battle={battle} />}
      {isFirstMove && !digging && (
        <p className="battle-hint">
          {card ? 'Agora escolha um quadrado do gramado' : 'Escolha uma planta para começar'}
        </p>
      )}
      {digging && playing && <p className="battle-hint">Escolha a planta que quer arrancar</p>}
      {hugeWaves > 0 && playing && (
        <p className="battle-alert" key={hugeWaves} role="alert">
          {lastWave ? 'Onda final!' : 'Uma onda enorme de zumbis!'}
        </p>
      )}
      {playing && paused && <PausePanel />}
      {loadFailed && <LoadFailedPanel />}
      {choosing && !loadFailed && <SeedChooser battle={battle} onBack={backToGarden} />}
      {(status === 'won' || status === 'lost') && <EndPanel battle={battle} />}
    </>
  );
}

function BattleMenu() {
  const { paused, togglePause } = useBattle();
  const { soundOn, toggleSound } = useGame();
  return (
    <div className="battle-menu" role="group" aria-label="Partida">
      <WoodButton small name="Pausar" theme="paper" aria-pressed={paused} onClick={togglePause}>
        {paused ? 'Continuar' : 'Pausar'}
      </WoodButton>
      <WoodButton
        small
        name="Som"
        theme="paper"
        icon={soundOn ? 'soundOn' : 'soundOff'}
        aria-label={soundOn ? 'Desligar o som' : 'Ligar o som'}
        onClick={toggleSound}
      />
    </div>
  );
}

/** Andamento da fase, com uma bandeira em cada onda enorme. */
function Progress({ battle }: { battle: Battle }) {
  const fill = useRef<HTMLSpanElement>(null);
  const { name, waves } = battle.level;
  const last = waves.at(-1)?.at ?? 1;
  useWorldEvent('frame', () => {
    if (fill.current) fill.current.style.transform = `scaleX(${battle.progress.toFixed(3)})`;
  });
  return (
    <div className="battle-progress">
      <span>{name}</span>
      <span className="battle-progress__track">
        <span className="battle-progress__fill" ref={fill} />
        {waves
          .filter(({ huge }) => huge)
          .map(({ at }) => (
            <i key={at} style={{ '--at': at / last } as CSSProperties} />
          ))}
      </span>
    </div>
  );
}

const backToGarden = () => {
  useBattle.getState().leave();
  useGame.getState().setView('scene');
};

function PausePanel() {
  const { togglePause, retry } = useBattle();
  return (
    <Panel title="Jogo pausado">
      <div className="battle-panel__buttons">
        <WoodButton name="Continuar" theme="green" onClick={togglePause}>
          Continuar
        </WoodButton>
        <WoodButton name="Recomeçar" theme="orange" onClick={retry}>
          Recomeçar
        </WoodButton>
        <WoodButton name="Voltar" theme="wood" onClick={backToGarden}>
          Voltar ao jardim
        </WoodButton>
      </div>
    </Panel>
  );
}

function LoadFailedPanel() {
  const retry = useBattle((state) => state.retry);
  return (
    <Panel title="Os zumbis não carregaram">
      <p>Confira a internet e tente de novo.</p>
      <div className="battle-panel__buttons">
        <WoodButton name="Tentar de novo" theme="green" onClick={retry}>
          Tentar de novo
        </WoodButton>
        <WoodButton name="Voltar" theme="wood" onClick={backToGarden}>
          Voltar ao jardim
        </WoodButton>
      </div>
    </Panel>
  );
}

function EndPanel({ battle }: { battle: Battle }) {
  const retry = useBattle((state) => state.retry);
  const won = battle.status === 'won';
  const next = won ? levelAfter(battle.level.id) : undefined;
  return (
    <Panel title={won ? 'Você venceu!' : 'Os zumbis chegaram à casa!'} late>
      <div className="battle-panel__buttons">
        {next && (
          <WoodButton name="Próxima" theme="green" onClick={() => playLevel(next.id)}>
            Próxima fase
          </WoodButton>
        )}
        <WoodButton name="De novo" theme={won ? 'orange' : 'green'} onClick={retry}>
          {won ? 'Jogar de novo' : 'Tentar de novo'}
        </WoodButton>
        <WoodButton name="Voltar" theme="wood" onClick={backToGarden}>
          Voltar ao jardim
        </WoodButton>
      </div>
    </Panel>
  );
}
