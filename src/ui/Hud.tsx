import { useBattle } from '@/state/battleStore';
import { ActionBar } from './ActionBar';
import { BattleHud } from './battle/BattleHud';
import { CameraBar } from './CameraBar';
import { PlantTray } from './PlantTray';
import { SpeechBubble } from './SpeechBubble';
import './hud.css';

/** Tudo o que fica por cima do jardim ou da batalha. */
export function Hud() {
  const battle = useBattle((state) => state.battle);
  if (battle) return <BattleHud battle={battle} />;
  return (
    <>
      <CameraBar />
      <PlantTray />
      <ActionBar />
      <SpeechBubble />
    </>
  );
}
