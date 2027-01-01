import { useState } from 'react';
import { useAlmanac } from '@/state/almanacStore';
import { useGame, useScenario, type CameraView } from '@/state/gameStore';
import { LevelPicker } from './battle/LevelPicker';
import { WoodButton } from './WoodButton';

const VIEWS: { view: CameraView; label: string }[] = [
  { view: 'scene', label: 'Cenário' },
  { view: 'close', label: 'De perto' },
  { view: 'pool', label: 'Piscina' },
  { view: 'board', label: 'Visão de jogo' },
];

/** Batalha, almanaque, câmeras, câmera lenta e som. */
export function CameraBar() {
  const { water } = useScenario();
  const { view, slowMotion, soundOn, setView, toggleSlowMotion, toggleSound } = useGame();
  const openAlmanac = useAlmanac((state) => state.goTo);
  const [isPicking, setIsPicking] = useState(false);
  return (
    <>
      <div className="bar bar--top" role="group" aria-label="Câmera e som">
        <WoodButton small name="Jogar" theme="orange" onClick={() => setIsPicking(true)}>
          Jogar
        </WoodButton>
        <WoodButton small name="Almanaque" theme="blue" onClick={() => openAlmanac('plants')}>
          Almanaque
        </WoodButton>
        {VIEWS.filter((item) => item.view !== 'pool' || water.length > 0).map((item) => (
          <WoodButton
            key={item.view}
            small
            name={item.label}
            theme={view === item.view ? 'green' : 'paper'}
            aria-pressed={view === item.view}
            onClick={() => setView(item.view)}
          >
            {item.label}
          </WoodButton>
        ))}
        <WoodButton
          small
          name="Câmera lenta"
          theme={slowMotion ? 'green' : 'paper'}
          aria-pressed={slowMotion}
          onClick={toggleSlowMotion}
        >
          Câmera lenta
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
      {isPicking && <LevelPicker onClose={() => setIsPicking(false)} />}
    </>
  );
}
