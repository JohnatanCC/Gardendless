# Arquitetura

A regra que segura o projeto: **conteúdo novo entra como pasta nova, sem mexer no motor.** Planta,
cenário e interação são dados e peças que o jogo encontra em uma lista.

## As camadas

Cada camada só pode usar as que estão **acima** dela na tabela. O `npm run lint` acusa quando
alguém quebra essa ordem.

| Pasta         | O que mora aqui                                               | Conhece Three.js? | Conhece React? |
| ------------- | ------------------------------------------------------------- | ----------------- | -------------- |
| `src/core`    | Ferramentas gerais: contas, sorteio, agenda, avisos           | não               | não            |
| `src/domain`  | **Regras do jogo:** grade, onde pode plantar, conforto, save  | não               | não            |
| `src/engine`  | **Motor:** visual cartoon, animação, piscina, partículas, som | sim               | não            |
| `src/content` | **O jogo em si:** plantas, cenários e interações              | sim               | não            |
| `src/state`   | O estado do jogo e as ações da pessoa                         | pouco             | sim            |
| `src/scene`   | A cena 3D em React Three Fiber                                | sim               | sim            |
| `src/ui`      | O HUD                                                         | não               | sim            |

`scene` e `ui` não se conhecem: as duas conversam pelo `state`.

## O caminho de uma ação

O que acontece quando você clica em um quadrado do gramado:

1. `scene/LawnInput` descobre o quadrado e chama `moveTo`.
2. `state/useGardenActions` pergunta a `domain/placement` se pode.
3. **Pode:** a store guarda o lugar novo (e salva), e `scene/PlantView` avisa a planta, que brota lá.
4. **Não pode:** a planta recusa, com som e balão.

Mouse, botões e teclado passam pelas mesmas funções, então a regra é sempre a mesma.

## Quem manda em quê

- **A store (`state/gameStore.ts`) diz o que é verdade:** quais plantas existem e onde estão.
- **O mundo (`engine/world/GardenWorld.ts`) diz como isso se mexe.** O método `step` roda tudo na
  mesma ordem, a cada quadro: agenda, água, interações, plantas, projéteis, partículas.
- O que muda 60 vezes por segundo **não passa pelo React**. Os componentes montam as peças, e o
  mundo cuida do movimento.
- O motor avisa por eventos (`world.events`), sem saber quem está escutando.

## A batalha

- **As regras ficam sozinhas em `domain/battle`.** `Battle` sabe de sol, recarga, vida, dano, ondas e
  fim de jogo, sem saber que existe 3D. Por isso dá para testar uma fase inteira em milésimos.
- **`engine/battle/BattleStage` só mostra** o que as regras avisam: faz a planta atacar, o zumbi
  andar, cair ou ser engolido, e toca os sons. Quem decide se um tiro acertou é sempre a regra.
- **`state/battleStore` guarda a partida** e nunca vai para o save. Enquanto há uma batalha,
  `useScenario` e `usePlants` devolvem o gramado e as plantas dela; fora disso, os do jardim.
- **`state/progressStore` guarda as fases vencidas**, em um save separado do jardim.
- Cada partida cria um `GardenWorld` novo. Nele não há interações entre vizinhas, todas as plantas
  ficam vivas em qualquer terreno, e o relógio só anda depois que os modelos carregam.
- Distâncias da batalha são em quadrados e tempos em segundos.

## Receitas

### Nova fase

Acrescente em `src/content/levels/index.ts`: cenário, cartas (até 5), sol inicial e ondas. O
`npm run test` joga a fase sozinho: ela precisa ser perdida por quem não planta nada e vencida por
quem joga de um jeito simples.

### Novo zumbi

Acrescente vida, velocidade e mordida em `src/content/zombies/index.ts`. O corpo atual é provisório,
feito de formas simples em `engine/battle/zombieParts.ts`, e todos os zumbis usam o mesmo. O que
ele leva na cabeça entra em `hat` e quebra quando a vida chega a `breaksAt`.

### Nova planta

1. **Modelo.** Um `.glb` com ossos e cinco animações: parada, ataque, feliz, dano e plantar. Passe
   por `npm run model -- entrada.glb public/plants/<id>/model.glb`: ele reduz para **40 mil
   triângulos** e cria as versões simplificadas para longe e para a sombra. A peça do rosto precisa
   ter `rosto` no nome, porque ela não é simplificada. A pintura vai em **2048×2048**.
   Etapas que só algumas plantas têm (`chew` e `swallow`, na Carnívora) são animações extras: a
   planta as informa em `clips` e escolhe a ordem em `nextAction`.
2. **Arquivos.** Crie `public/plants/<id>/` com o modelo, a pintura e a pasta `sounds`.
3. **Código.** Crie `src/content/plants/<id>/`:
   - `index.ts` descreve a planta: nome, família, onde vive, retrato, sons e botão de ataque. Em
     `battle` ficam preço, recarga, vida, ataque e sol. O tempo até o golpe (`windup`) precisa bater
     com a animação.
   - `<Nome>Actor.ts` estende `PlantActor` e escreve o que ela tem de particular em `animate`.
     Animação, som, terra, poeira, recusa e retrato já vêm prontos.
4. **Lista.** Acrescente em `src/content/plants/index.ts`.
5. **Jardim.** Inclua em `starters` do cenário. Um jardim já salvo recebe a planta nova uma vez só,
   no lugar indicado ou no quadrado livre mais perto, e as outras não saem do lugar
   (`deliverNewPlants`, em `src/domain/save.ts`).

`npm run test` confere sozinho se os sons existem, se não há id repetido e se ela cabe no lugar.

**Comportamentos prontos para reusar**, em `src/engine/behaviours/poke`:

- `NeckStretch`: estica o pescoço até encostar em algo. Serve para plantas com caule.
- `Startle`: susto e braveza. Serve para plantas com cabo de catapulta.

Os dois recebem os nomes dos ossos, então o repolho e a ervilha verde só precisam informar os deles.
Uma planta da família `catapult` também precisa de `heldPoint` e `heldAngle`, como a Emaranhalga.

### Nova interação

1. Crie `src/content/interactions/<nome>.ts` com um `InteractionDefinition`: a família de quem
   começa, a de quem recebe, o descanso e a cena.
2. Acrescente os papéis novos em `src/engine/behaviours/reactions.ts`.
3. No `animate` de cada planta, leia `this.reaction` e reaja.
4. Acrescente na lista de `src/content/interactions/index.ts`.

O sistema já cuida de achar vizinhas, esperar as duas ficarem paradas, descansar entre uma vez e
outra e interromper quando algo muda. Várias duplas podem interagir ao mesmo tempo.

### Novo cenário

1. Crie `src/content/scenarios/<id>/index.ts` com um `ScenarioDefinition`: tamanho da grade,
   quadrados de água, plantas iniciais, luz, câmeras e a lista de peças.
2. As peças prontas ficam em `src/engine/scenery`: céu, nuvens, morros, árvores, arbustos, cerca,
   casinha, gramado, pedras, grama, flores e borboletas. Todas aceitam cores e posições.
3. Acrescente em `src/content/scenarios/index.ts`.

Hoje o jogo mostra um cenário por vez e ainda não tem botão de trocar.

### Nova regra de humor

Tudo passa por `src/domain/comfort.ts`, que devolve um número de 0 (murcha) a 1 (viva). Cor,
postura e olhos já obedecem a ele. Para clima, vizinhas ou rega:

1. Acrescente o dado em `Surroundings` e em `PlantRules`.
2. Faça a conta em `comfort` e escreva o teste ao lado.
3. Preencha o dado novo em `PlantActor.comfort`.

### Mapa que se arrasta (etapa 5)

O caminho mais curto a partir daqui:

1. Um `GardenWorld` por jardim, cada um dentro de um grupo com posição própria no mapa.
2. O centro do jardim hoje é a origem em `domain/grid.ts`, no shader da água e no da grama. Passar a
   posição do jardim por esses três pontos.
3. Trocar o giro do `CameraRig` por arrastar, na vista de cima.
4. Montar só os jardins que a câmera enxerga. Longe, parar o `step` deles.

## Desempenho

Abra `http://localhost:5173/?plantas=20` com o `npm run dev`: o jardim enche e o fps aparece no
título da aba. O jardim salvo não é tocado. A meta é ficar perto de 60 fps com 20 plantas.

O que mantém o jogo leve, para não desfazer sem querer:

- **Níveis de detalhe** (`engine/render/detail.ts`): planta longe da câmera e sombra usam menos
  triângulos.
- **Sombras** são redesenhadas quadro sim, quadro não (`scene/Lighting.tsx`).
- **Luzes** são três, divididas por todos (`world.lights.shine`). Não crie `PointLight` em planta:
  cada uma encarece todos os pixels da cena.
- **Partículas** saem em lote, uma chamada por material. Reaproveite materiais.
- **Nitidez automática** (`core/ResolutionGovernor.ts`): se a máquina não acompanha, a cena perde um
  pouco de resolução; o HUD não.

Ao medir, desconfie do fps: a tela só troca de quadro em intervalos fixos, e um ganho pode não
aparecer nele. O tempo da placa de vídeo (`EXT_disjoint_timer_query_webgl2`) mostra a verdade.

## Limites conhecidos

- **Moldura das plantas.** Com umas 20 plantas, ela cobre boa parte do jardim. Precisa de outro
  desenho antes disso.
- **Three.js fixo na 0.170.** O visual altera shaders internos da biblioteca. Dá para atualizar,
  mas confira contorno, água e olhos depois.
- **Até 8 plantas com aro de espuma na água** ao mesmo tempo (`MAX_FLOATERS`, em `engine/pool/Pool.ts`).

## Testes

- `npm run test` cobre regras, save, contorno da piscina, interações e conteúdo.
- Visual e som não têm teste automático: abra o jogo e olhe.
- Com `npm run dev`, o mundo fica no console como `gardendless`. Por exemplo,
  `gardendless.readyActors[0].perform('happy')`.
