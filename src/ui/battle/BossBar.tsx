import { useRef } from 'react';
import type { Battle } from '@/domain/battle/Battle';
import { useWorldEvent } from '@/state/worldContext';

/** A vida do chefão, com uma marca em cada ponto em que a concha racha. Só aparece enquanto ele está no gramado. */
export function BossBar({ battle }: { battle: Battle }) {
  const bar = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const boss = battle.level.waves
    .flatMap(({ zombies }) => zombies)
    .map((id) => battle.zombieStats(id))
    .find((stats) => stats.boss);
  useWorldEvent('frame', () => {
    if (!bar.current || !fill.current) return;
    const zombie = battle.zombies.find(({ stats }) => stats.boss);
    bar.current.hidden = !zombie;
    if (!zombie) return;
    const share = Math.max(0, zombie.health / zombie.stats.health);
    fill.current.style.transform = `scaleX(${share.toFixed(3)})`;
    bar.current.classList.toggle('boss-bar--furious', share <= zombie.stats.boss!.fury.below);
  });
  if (!boss?.boss) return null;
  return (
    <div className="boss-bar" ref={bar} role="group" aria-label={`Vida de ${boss.name}`} hidden>
      <span>{boss.name}</span>
      <span className="boss-bar__track">
        <span className="boss-bar__fill" ref={fill} />
        {boss.boss.cracks.map((at) => (
          <i key={at} style={{ left: `${at * 100}%` }} />
        ))}
      </span>
    </div>
  );
}
