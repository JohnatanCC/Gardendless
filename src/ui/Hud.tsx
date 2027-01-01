import { useAlmanac } from '@/state/almanacStore';
import { useBattle } from '@/state/battleStore';
import { AlmanacBook } from './almanac/AlmanacBook';
import { ActionBar } from './ActionBar';
import { BattleHud } from './battle/BattleHud';
import { CameraBar } from './CameraBar';
import { PlantTray } from './PlantTray';
import { SpeechBubble } from './SpeechBubble';
import './hud.css';

/** Tudo o que fica por cima do jardim ou da batalha. */
export function Hud() {
  const battle = useBattle((state) => state.battle);
  const page = useAlmanac((state) => state.page);
  if (page) return <AlmanacBook page={page} />;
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
