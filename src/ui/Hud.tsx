import { useAlmanac } from '@/state/almanacStore';
import { useBattle } from '@/state/battleStore';
import { useScreen } from '@/state/screenStore';
import { useWorld } from '@/state/worldContext';
import { AlmanacBook } from './almanac/AlmanacBook';
import { ActionBar } from './ActionBar';
import { BattleHud } from './battle/BattleHud';
import { CameraBar } from './CameraBar';
import { MenuHud } from './menu/MenuHud';
import { PlantTray } from './PlantTray';
import { SpeechBubble } from './SpeechBubble';
import './hud.css';

/** Tudo o que fica por cima do jardim ou da batalha. */
export function Hud() {
  // cada mundo começa com a interface zerada
  return <HudOf key={useWorld().object.uuid} />;
}

function HudOf() {
  const screen = useScreen((state) => state.screen);
  const battle = useBattle((state) => state.battle);
  const page = useAlmanac((state) => state.page);
  if (page) return <AlmanacBook page={page} />;
  if (battle) return <BattleHud battle={battle} />;
  if (screen !== 'garden') return <MenuHud screen={screen} />;
  return (
    <>
      <CameraBar />
      <PlantTray />
      <ActionBar />
      <SpeechBubble />
    </>
  );
}
