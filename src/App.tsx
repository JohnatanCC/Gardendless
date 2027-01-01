import { ErrorBoundary } from './ErrorBoundary';
import { GardenCanvas } from './scene/GardenCanvas';
import { WorldProvider } from './state/WorldProvider';
import { Curtain } from './ui/Curtain';
import { Hud } from './ui/Hud';
import { Stage } from './ui/Stage';
import { LoadingScreen } from './ui/loading/LoadingScreen';

export function App() {
  return (
    <ErrorBoundary>
      <Stage>
        <WorldProvider>
          <GardenCanvas />
          <Hud />
        </WorldProvider>
        <Curtain />
        <LoadingScreen />
      </Stage>
    </ErrorBoundary>
  );
}
