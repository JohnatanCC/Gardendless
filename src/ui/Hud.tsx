import { ActionBar } from './ActionBar';
import { CameraBar } from './CameraBar';
import { PlantTray } from './PlantTray';
import { SpeechBubble } from './SpeechBubble';
import './hud.css';

/** Tudo o que fica por cima do jardim. */
export function Hud() {
  return (
    <>
      <CameraBar />
      <PlantTray />
      <ActionBar />
      <SpeechBubble />
    </>
  );
}
