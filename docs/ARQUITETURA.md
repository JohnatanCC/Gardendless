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
- **Cada fileira tem um cortador de grama** (`battle.mowers`), que liga quando um zumbi sai do gramado,
  derruba todos da fileira e não volta. `MowerActor` mostra; no fim da fase ele termina a travessia
  mesmo com as regras paradas.
- Distâncias da batalha são em quadrados e tempos em segundos.

- **A pá** é `battle.dig(quadrado)`. Na store, `digging` e `card` nunca valem ao mesmo tempo, e `ShovelActor` mostra.

## O almanaque

- `state/almanacStore` diz a parte aberta (`page`) e o personagem escolhido. Com ele aberto, `useScenario` devolve um
  dos cenários de `content/scenarios/almanaque`, que ficam fora de `SCENARIOS`, e o mundo é outro.
- `engine/almanac` tem os palcos: `PlantShow` (com o zumbi de papelão) e `ZombieShow` (cova, tiros e truques). Os dois
  usam os mesmos `PlantActor` e `ZombieActor` do jogo, sem cópia.
- As defesas dos zumbis valem como na batalha (`domain/battle/training.ts`), mas cinco tiros derrubam qualquer um.
- As barras da ficha saem dos números do jogo (`content/almanac/meters.ts`); os textos ficam em
  `content/almanac/index.ts`. Um teste acusa planta ou zumbi sem página.
- A câmera encaixa o personagem no espaço que o livro deixa livre (`scene/fitShow.ts`).
- Peça de cenário com `tap` responde ao clique, só no almanaque.

### O truque da câmera

Na batalha, o chão é visto de cima e os personagens são vistos de frente, como em um desenho. Nenhuma
câmera faz isso sozinha, então plantas, zumbis e fundo **deitam para trás**, girando pela base, e
flutuam um pouco na direção da câmera para não entrar no chão. No jardim nada disso acontece.

- `engine/battle/lean.ts` tem os ângulos. `world.lean.apply(ponto)` leva "tal altura acima do chão"
  para o lugar em que isso aparece, e `undo` faz o contrário.
- **Planta nova:** tudo que usa altura fora do modelo (projétil, centro dos olhos) passa por
  `world.lean`. Quem mexe em `root.rotation.x` soma a inclinação. Os ossos não precisam de nada.
- **Cenário novo:** `engine/scenery/leaning.ts` deita cada peça. Com `FACING` ela fica bem de frente
  (céu, névoa); com o ângulo de `BATTLE_LEAN`, ainda se vê um pouco de cima. `lift` faz a peça
  flutuar: use mais nas fundas, como a casa, para a parte de trás não entrar no chão. O chão acaba na
  linha do horizonte, no pé da cerca.
- `posed`, no mesmo arquivo, vira uma peça para uma pose escolhida na tela. A casa usa isso para
  mostrar a fachada mesmo virada para o gramado.
- A lente da batalha é bem fechada (`FOV` em `content/scenarios/battleShot.ts`), então o gramado
  aparece quase como um retângulo. O jardim (`gramado`) e as fases (`jardim-de-dia`) são cenários
  separados.

## Abertura, menu e cortina

A tela 3D e o som são **um só do começo ao fim**. Trocar de lugar troca o `GardenWorld` e o que está em cena
(`WorldStage`, em `scene/GardenCanvas.tsx`), e nunca o `Canvas`: refazê-lo travava o jogo por quase dois segundos.

- **Abertura:** `state/bootStore.ts` baixa plantas, zumbis e sons, e `scene/WarmUp.tsx` mostra cada um à placa de
  vídeo, com `ui/loading` na frente. Planta ou zumbi novo entra sozinho. Os personagens da barra são imagens leves em
  `public/loading`, tiradas dos modelos.
- **Troca de lugar:** sempre por `state/places.ts`. A cortina cobre, o lugar troca por trás dela, e
  `scene/ArrivalWatch.tsx` só a abre quando tudo carregou e está liso. Coberto, o tempo do jogo fica parado.
- **Menu:** `engine/menu` desenha a entrada (`GardenGate`) e o cemitério das fases (`LevelYard`). Cada parte clicável é
  um `MenuSpot`, e `ui/menu/MenuHud.tsx` põe por cima dela um botão invisível de verdade, que serve para mouse, toque
  e teclado. Fase nova ganha a lápide sozinha.
- **Tela ultrawide:** `core/stage.ts` limita o jogo a 16:9 e `ui/Stage.tsx` põe as estampas de `public/sides` nas
  sobras. Por isso, conta de tela usa `stage()`, e não `innerWidth`, e o CSS usa `calc(var(--vw) * 10)`, e não `10vw`.
- **Memória:** ao sair de um lugar, `disposeObject` devolve a memória de vídeo. Os materiais ficam de propósito: é por
  eles que os efeitos continuam prontos.

## Receitas

### Nova fase

Acrescente em `src/content/levels/index.ts`: cenário, plantas, sol do céu e ondas. Toda fase começa com 50 de sol
(`STARTING_SUN`) e 20 segundos de preparo (`PREPARATION`), somados ao `at` das ondas; a de esteira não usa nenhum dos dois. O `npm run test` joga a
fase sozinho: ela precisa ser perdida por quem não planta nada, vencida
por quem joga de um jeito simples e terminar sem sol sobrando. Se faltar ou sobrar sol, mexa primeiro
no `every` da fase; o preço e a produção das plantas valem para todas.

### Novo zumbi

Escreva a página dele em `src/content/almanac/index.ts`. Acrescente vida, velocidade e golpe em `src/content/zombies/index.ts`: `bite` come a planta aos poucos e
`smash` a esmaga de uma vez, depois de erguer o que carrega. `tooBig` é quem não cabe na boca da Carnívora.

O corpo fica em `src/content/zombies/look.ts`: a pasta em `public/battle/` e as medidas (`ZombieBody`:
perna, passo, giro, sombra, peças que caem). Os movimentos são os mesmos para todos, em
`engine/battle/ZombieActor.ts`, e o golpe do gigante está em `smashPose.ts`. A fase só baixa os corpos que usa.
O modelo precisa dos ossos listados em `engine/battle/ZombieRig.ts` e não leva animações; a receita está em
`tools/models/zumbi/`. O que ele leva na cabeça entra em `hat` e quebra quando a vida chega a
`breaksAt`; o vaso e o balde são desenhados em `engine/battle/hats.ts`.

O corpo do zumbi-básico (`public/battle/zombie`) serve também ao de vaso, ao de balde, ao zumbi-porta e ao zumbi-bandeira; o zumbinho tem
o dele (`public/battle/small`). Quem fortalece os outros preenche `rally` nas regras e `grip` no corpo, e a bandeira é
desenhada em `engine/battle/rallyFlag.ts`. Quem leva porta preenche `shield` nas regras e `door` no corpo, e ela é
desenhada em `engine/battle/screenDoor.ts`: só `pierce` e `lob` passam por ela. Chapéus
ficam em `engine/battle/hats.ts`. Quem voa preenche `balloon` nas regras e `flight` no corpo, e o modelo tem o osso
`balao`. Só o alcançam os tiros com `sky`, os com `tall` e os arremessos (`lob`), e eles gastam a vida do balão
(`balloon.health`): cada golpe que ele aguenta é um evento `balloonHurt`, e o último, `popped`. Quem salta preenche `vault` e `pole`, com o osso `vara` (`vaultPose.ts`).
Quem leva outro zumbi nas costas preenche `rider` nas regras e `back` no corpo (`BackRider.ts` e `riderPose.ts`). O
corpo de quem ele leva é baixado junto.

Com `slots`, a fase espera `battle.begin(plantas)` antes de andar. Enquanto isso, a câmera usa `lineup` e
`engine/battle/ZombieLineup.ts` mostra os zumbis na calçada; quantos de cada tipo sai de `domain/battle/lineup.ts`.
`world.clearing` diz o quanto a névoa recuou, e só sai de zero nessa hora. Com `conveyor`, as plantas chegam por
`battle.belt`, de graça.

O frio vem do ataque `freeze` de uma planta: `hold` é quanto dura o gelo e `chill`, o ritmo e o tempo da lentidão que
vem depois. Cada zumbi guarda `frozen` e `chilled`, e `paceOf` diz o ritmo dele agora. As regras e a animação usam
o tempo multiplicado por esse ritmo, então um golpe novo já fica lento sozinho: dentro dele, use `strideOf` e nunca
`speedOf`, que já conta o frio. Os cristais nos pés estão em `engine/battle/IceBlock.ts`.

Quem suga vida usa o ataque `drain`. A planta guarda `absorbed`, o que já juntou, e `hauntedFor`, os segundos desde o
primeiro gole: depois de `patience` sai o evento `fading`, e depois de `fuse` ela explode com `absorbed / capacity` da
força. Cada gole é um evento `drained`, que chega à planta em `drain(pontos, quanto encheu)`.

Quem deixa fogo no chão tem `trail` no ataque `shot`: dano por segundo e quantos segundos cada ponto queima. A frente do
fogo anda com o tiro, fere a cada meio segundo (`BURN_EVERY`) e a morte tem a causa `burn`. O desenho acompanha a mesma
conta em `content/plants/folha-infernal/FirePath.ts`.

### O chefão

Quem tem `boss` nas regras é guiado por `domain/battle/BossFight.ts`: rastejar, esmagar, deixar gosma (`battle.slime`),
cuspir, girar e mudar de fileiras. A fileira dele é fracionária (1,5 fica entre a 1 e a 2), então pergunte sempre a
`occupies` (`domain/battle/rows.ts`) e nunca compare `row` direto. Cada etapa de um ataque é um `act` e um evento
`bossActs`; a concha avisa com `cracked` e a fúria com `enraged`.

O desenho está em `engine/battle/boss/`. `BossActor` e `ZombieActor` cumprem o mesmo contrato (`engine/battle/fighter.ts`),
e o palco não sabe qual é qual. São duas peças, o corpo e a concha, e as poses saem de `bossPose.ts`, sem animação no
modelo. As rachaduras são uma imagem com uma etapa em cada cor (`cracks.jpg`). A gosma do chão é um plano só para o
gramado todo (`GooField.ts`), e a onda do cuspe são espinhos repetidos (`GooSpikes.ts`). A receita do modelo está em
`tools/models/es-garg-ot/`.

Um tiro que muda a cada tantos disparos usa `charge` no ataque `shot`: `after` diz quantos saem antes, e `hold` e `chill`,
o frio dele. A planta recebe o aviso `charged`, e quem cospe ervilhas troca o tiro em `shotFrom`. A Gelevilha faz assim.

### Nova música

Ponha o arquivo em `public/battle/music/` e escolha quando ela toca em `src/content/battle/music.ts`. As músicas são
tocadas do arquivo aos poucos (`AudioEngine.playMusic`), com uma por vez, e abaixam quando o jogo pausa.

### Nova planta

1. **Modelo.** Um `.glb` com ossos e cinco animações: parada, ataque, feliz, dano e plantar. Passe
   por `npm run model -- entrada.glb public/plants/<id>/model.glb`: ele reduz para **40 mil
   triângulos** e cria as versões simplificadas para longe. A peça do rosto precisa
   ter `rosto` no nome, porque ela não é simplificada. A pintura vai em **1024×1024**; termine com
   `tools/models/padronizar.py`, que a deixa nesse tamanho, sem chuvisco e sem fundo preto. O monte de terra e
   a sombra são iguais para todas: o jogo cuida deles.
   Etapas que só algumas plantas têm (`chew` e `swallow`, na Carnívora) são animações extras: a
   planta as informa em `clips` e escolhe a ordem em `nextAction`.
2. **Arquivos.** Crie `public/plants/<id>/` com o modelo, a pintura e a pasta `sounds`.
3. **Código.** Crie `src/content/plants/<id>/`:
   - `index.ts` descreve a planta: nome, o que ela faz (`about`, para a tela de escolha), família (`family`), onde vive, retrato, sons e botão de ataque. Em
     `battle` ficam preço, recarga, vida, ataque e sol. O tempo até o golpe (`windup`) precisa bater
     com a animação.
   - `<Nome>Actor.ts` estende `PlantActor` e escreve o que ela tem de particular em `animate`.
     Animação, som, terra, poeira, recusa e retrato já vêm prontos. No retrato, a câmera e o ângulo são os
     mesmos para todas: a planta só diz onde fica o rosto (`face`) e a altura do que aparece (`size`).
     Quem produz sol e quer se preparar antes informa `sun.windup`: na batalha, a animação de ataque
     começa esse tempo antes de o sol sair (evento `sunComing`). O Girassol faz assim.
     Quem muda conforme apanha estende `flinch(left)`, que recebe a vida de 1 a 0, e troca `crumbs`,
     as cores do que voa na mordida. A Noz faz assim.
   - Avisos das regras que só valem para algumas plantas (engoliu, terminou de mastigar, a mina armou ou
     explodiu, entrou na terra ou saiu dela) chegam em `cue`. A Batata-mina faz assim.
     Quem arremessa usa `content/plants/LobShot.ts`: basta dar a ele o objeto que voa e as cores dos pedaços.
     Quem cospe ervilhas usa `content/plants/PeaActor.ts`: basta dizer onde fica a boca e os segundos em que
     cada uma sai. Para soltar várias por ataque, preencha `volley` no `attack`. A Duplaervilha faz assim.
     Outro tiro reto estende `content/plants/StraightShot.ts`. Com `pierce` no `attack`, ele atravessa vários
     zumbis e perde dano a cada um. Quem se enterra quando um zumbi chega preenche `burrow` em `battle`. O Cacto
     usa os três. Na batalha as plantas flutuam inclinadas e o gramado não esconde nada: ele corta o próprio
     corpo na linha da terra, com `clippingPlanes`.
     Olhos que já vêm na pintura ganham pálpebras e brilho com `engine/render/livingEyes.ts`.
   - A cor do fundo do retrato vem da família, em `src/content/families.ts`: a planta só diz a `family` dela.
4. **Lista.** Acrescente em `src/content/plants/index.ts`.
5. **Jardim.** Inclua em `starters` do cenário. Um jardim já salvo recebe a planta nova uma vez só,
   no lugar indicado ou no quadrado livre mais perto, e as outras não saem do lugar
   (`deliverNewPlants`, em `src/domain/save.ts`).

`npm run test` confere sozinho se os sons existem, se não há id repetido e se ela cabe no lugar.

**Comportamentos prontos para reusar**, em `src/engine/behaviours/poke`:

- `NeckStretch`: estica o pescoço até encostar em algo. Serve para plantas com caule.
- `Startle`: susto e braveza. Serve para plantas com cabo de catapulta.

Os dois recebem os nomes dos ossos, então o repolho só precisa informar os dele.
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
4. Se houver batalha nele, use `battleShot` na câmera `battle`: ela encaixa o gramado em qualquer tela,
   fora do HUD. Deixe livre a faixa à direita do gramado, por onde os zumbis entram. Na câmera `lineup`, use
   `lineupShot`, e leve o chão até x = 15 para quando a névoa (`recede`) recuar.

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

- **Níveis de detalhe** (`engine/render/detail.ts`): planta longe da câmera usa menos triângulos.
- **Sombras** são círculos no chão (`engine/world/GroundShadows.ts`), do tamanho de cada corpo e todos em uma
  chamada só. Não ligue `castShadow` nem `shadows` no Canvas: a cena inteira seria desenhada de novo.
- **Material único** (`characterToon` em `engine/render/toon.ts`) para plantas e zumbis: as mesmas três faixas
  de luz. Olhos, brilho e boca entram por cima dele, com os trechos de `livingEyes.ts`.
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
- Visual não tem teste automático: abra o jogo e olhe.
- Nos sons, `src/content/sounds.test.ts` mede a altura de cada um (`tools/sounds/loudness.ts`) e acusa o que
  destoa dos outros. Se o som é bonito, só o ouvido diz.
- Com `npm run dev`, o mundo fica no console como `gardendless`. Por exemplo,
  `gardendless.readyActors[0].perform('happy')`.
