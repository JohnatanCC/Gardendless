import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { loadSpecies, PLANTS } from '@/content/plants';
import { DAY_GARDENS } from '@/content/scenarios/jardim-de-dia';
import { getZombie, ZOMBIES } from '@/content/zombies';
import { loadZombieLooks } from '@/content/zombies/look';
import { newZombie } from '@/domain/battle/Battle';
import { createFighter } from '@/engine/battle/fighter';
import { disposeObject } from '@/engine/render/cartoonMesh';
import { takeFigure, takePortrait, takeZombiePortrait } from '@/engine/render/portrait';
import { useBoot } from '@/state/bootStore';
import { useGame } from '@/state/gameStore';
import { useWorld } from '@/state/worldContext';

import { buildPiece, seedOf } from './buildPiece';

/** Deixa o navegador desenhar a barra entre uma tarefa pesada e outra. */
const breathe = () => new Promise((resolve) => setTimeout(resolve, 16));

/**
 * Na abertura, mostra cada personagem e o jardim das fases uma vez à placa de vídeo. A primeira vez é a que trava, porque
 * prepara a pintura e os efeitos dele, então ela acontece com a tela de carregamento na frente. De
 * quebra saem os retratos das cartas.
 */
export function WarmUp() {
  const world = useWorld();
  const { gl, scene, camera } = useThree();
  const stage = useBoot((state) => state.stage);
  useEffect(() => {
    if (stage !== 'warming') return;
    let isOver = false;
    const { portraits, setPortrait, setFigure } = useGame.getState();
    const plants = PLANTS.map(({ id }) => async () => {
      const actor = (await loadSpecies(id))(world, `retrato-${id}`);
      if (!portraits[id]) setPortrait(id, takePortrait(gl, actor));
      setFigure(id, takeFigure(gl, actor));
      // o retrato sai em uma tela à parte; a do jogo pede os próprios efeitos
      await gl.compileAsync(actor.root, camera, scene);
    });
    const zombies = ZOMBIES.map(({ id }) => async () => {
      const model = newZombie(`retrato-${id}`, getZombie(id), { row: 0, x: 0 });
      const actor = createFighter(world, model, (await loadZombieLooks([id]))(id), {
        waiting: true,
      });
      await gl.compileAsync(actor.root, camera, scene);
      if (!portraits[id]) setPortrait(id, takeZombiePortrait(gl, actor, model.stats));
      actor.dispose();
    });
    // o jardim das fases: as árvores ficam guardadas, e os efeitos, prontos
    const garden = DAY_GARDENS[0].scenery.map((build, i) => async () => {
      const { object } = buildPiece(build, seedOf(DAY_GARDENS[0], i), world);
      await gl.compileAsync(object, camera, scene);
      disposeObject(object, { textures: true });
    });
    const jobs = [...plants, ...zombies, ...garden];
    void (async () => {
      for (const [i, job] of jobs.entries()) {
        await breathe();
        if (isOver) return;
        // quem não puder ser preparado agora aparece do mesmo jeito, só que com a travada
        await job().catch((error: unknown) => console.warn('Ficou sem preparo:', error));
        if (isOver) return;
        useBoot.getState().warm((i + 1) / jobs.length);
      }
    })();
    return () => {
      isOver = true;
    };
  }, [stage, world, gl, scene, camera]);
  return null;
}
