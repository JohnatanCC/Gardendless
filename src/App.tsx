import { ErrorBoundary } from './ErrorBoundary';
import { GardenCanvas } from './scene/GardenCanvas';
import { WorldProvider } from './state/WorldProvider';
import { AlmanacCurtain } from './ui/almanac/AlmanacCurtain';
import { Hud } from './ui/Hud';

export function App() {
  return (
    <ErrorBoundary>
      <WorldProvider>
        <GardenCanvas />
        <Hud />
      </WorldProvider>
      <AlmanacCurtain />
    </ErrorBoundary>
  );
}
