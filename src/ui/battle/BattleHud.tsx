import { useRef, type CSSProperties } from 'react';
import { levelAfter } from '@/content/levels';
import type { Battle } from '@/domain/battle/Battle';
import { useBattle } from '@/state/battleStore';
import { useGame } from '@/state/gameStore';
import { playLevel } from '@/state/playLevel';
import { useWorldEvent } from '@/state/worldContext';
import { WoodButton } from '../WoodButton';
import { Panel } from './Panel';
import { SeedBar } from './SeedBar';
import { SunLayer } from './SunLayer';
import './battle.css';

/** Tudo o que fica por cima do gramado durante uma fase. */
export function BattleHud({ battle }: { battle: Battle }) {
  const { paused, status, hugeWaves, card, plants } = useBattle();
  const playing = status === 'playing';
  const isFirstMove = playing && !plants.length && battle.time < 20;
  return (
    <>
      <SunLayer battle={battle} />
      <SeedBar battle={battle} />
      <BattleMenu />
      <Progress battle={battle} />
      {isFirstMove && (
        <p className="battle-hint">
          {card ? 'Agora clique em um quadrado do gramado' : 'Escolha uma planta para começar'}
        </p>
      )}
      {hugeWaves > 0 && playing && (
        <p className="battle-alert" key={hugeWaves} role="alert">
          Uma onda enorme de zumbis!
        </p>
      )}
      {playing && paused && <PausePanel />}
      {!playing && <EndPanel battle={battle} />}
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

function EndPanel({ battle }: { battle: Battle }) {
  const retry = useBattle((state) => state.retry);
  const won = battle.status === 'won';
  const next = won ? levelAfter(battle.level.id) : undefined;
  return (
    <Panel title={won ? 'Você venceu!' : 'Os zumbis chegaram à casa!'}>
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
