import { useScenario } from '@/state/gameStore';

/** Sol e luz do céu, nas cores do cenário. As sombras são círculos no chão (`GroundShadows`). */
export function Lighting() {
  const { sun, ambient } = useScenario().light;
  return (
    <>
      <hemisphereLight args={[ambient.sky, ambient.ground, ambient.intensity]} />
      <directionalLight position={sun.position} color={sun.color} intensity={sun.intensity} />
    </>
  );
}
