# Como os modelos foram preparados

`optimize.mjs` é o único que faz parte do dia a dia: `npm run model` deixa um `.glb` pronto leve
para o jogo. O modelo original de cada planta deve ser guardado, porque a redução não tem volta.

Os scripts em Python transformaram os arquivos do Meshy nos `model.glb` animados do jogo. **Eles são
rascunho de referência:** leem arquivos intermediários que não vieram para o projeto, então não
rodam sozinhos. Servem para consultar como cada passo foi feito quando chegar a próxima planta.

| Script                                          | O que faz                                                           |
| ----------------------------------------------- | ------------------------------------------------------------------- |
| `emaranhalga_seg.py`, `emaranhalga_parts.py`    | Separa corpo, braço, alga, rosto e raízes                           |
| `emaranhalga_eye3.py`                           | Tira o contorno dos olhos (`eyes.png`)                              |
| `emaranhalga_build.py`                          | Monta ossos, animações e pintura                                    |
| `solar_edit.py`                                 | Afina as pétalas e abre o tubo da boca                              |
| `solar_olhos.py`                                | Mede os olhos (viraram `measurements.ts`)                           |
| `solar_build_sol.py`                            | Monta ossos, animações e pintura                                    |

As pastas `carnivora` e `dispara-ervilha` são diferentes: elas **rodam sozinhas**. `bash tools/models/carnivora/refazer.sh` refaz
o modelo do jogo a partir de `modelos/carnivora/partes.npz` (precisa do Blender). Os movimentos ficam
em `animacoes.py` e os ossos em `ossos.py`.

`bash tools/models/dispara-ervilha/refazer.sh <original.glb>` refaz a Dispara-ervilha a partir do
arquivo que veio do Meshy (`Cute_Green_Cartoon_Plant_Character`), que não está no projeto: guarde o
original. `corrigir.py` conserta malha e pintura sem mudar o jeito do original: tira só o olho do lado que o
jogo não mostra, apaga os brilhos dos olhos, que o jogo desenha, alisa o sulco em volta deles e põe uma sombra
leve. `ossos.py` põe os ossos e `animacoes.py` os movimentos.
As curvas de animação ficam em `clipes.py`, para as próximas plantas usarem também.

`bash tools/models/girassol/refazer.sh <original.glb>` faz o mesmo com o Girassol
(`Smiling_Sunflower_Sprout`). Nele, olhos, boca e espinhos vieram em relevo: `corrigir.py` alisa o rosto e
passa os espinhos para a pintura das pétalas.

`bash tools/models/noz/refazer.sh <original.glb>` faz a Noz (`Cute_Cartoon_Golden_Hamster`). A casca veio
cheia de gomos esculpidos: `corrigir.py` alisa o corpo, mede o relevo que saiu e o pinta como sulco, sombra e
luz, e por isso bastam 10 mil triângulos. Ele também desenha as rachaduras (`cracks.jpg`). Use essa receita
quando o relevo for só textura.

`bash tools/models/repolho-pulta/refazer.sh <original.glb>` faz o Repolho-pulta (`Friendly_Green_Slime_Warrior`;
o arquivo com "Catapult" no nome é a Batata-mina). `corrigir.py` alisa o rosto e o repolho da concha e passa
olhos, sobrancelhas e sorriso para a pintura. A concha e o repolho são uma casca só: o osso `repolho` vira a
bola para dentro no arremesso, e ela mesma forra a concha vazia.

`bash tools/models/batata-mina/refazer.sh <original.glb>` faz a Batata-mina (`Smiling_Pug_Dog_with_Catapult`).
Olhos, boca, dente e manchas vieram cavados: `corrigir.py` alisa o corpo e pinta neles a sombra do buraco. As
pedras e o botão continuam sendo forma.

`bash tools/models/duplaervilha/refazer.sh <original.glb>` faz a Duplaervilha
(`Green_cartoon_plant_character_with_big`). O contorno e o brilho dos olhos e as nervuras das folhas vieram
cavados e viraram só pintura; as sobrancelhas continuam sendo forma.

`bash tools/models/cacto/refazer.sh <original.glb>` faz o Cacto (`Spooky_Cartoon_Zombie_Pumpkin_Head`). Os gomos
vieram cavados e viraram uma linha pintada; a flor e as pedras, que eram de uma cor só, ganharam sombra. Espinhos e
flor continuam sendo forma. Os olhos ficavam no fundo de um vão: `corrigir.py` fecha o vão com uma pele lisa, pinta nela
o que se via lá dentro e dá ao rosto um retalho só na textura. `ossos.py` engrossa o tronco (`forma`), porque o
original era magro perto das outras plantas.

`bash tools/models/alfaceberg/refazer.sh <original.glb>` faz o Alfaceberg (`Cute_Blue_Cat_Mascot_Logo`). O modelo veio
sem olhos e de costas: `corrigir.py` o vira para a frente, alisa a bola só onde ficam os olhos e os pinta no lugar do
desenho de referência. O brilho branco não é pintado, porque o jogo desenha um que segue o olhar. A forma é a do original.

`bash tools/models/pimenta-fantasma/refazer.sh <original.glb>` faz a Pimenta-fantasma (`Blue_Friendly_Raindrop_Character`).
Olhos e boca vieram cavados: `corrigir.py` alisa o rosto e deixa só o sorriso na pintura. Os olhos são desenhados pelo jogo
(`materials.ts`), nas cores do original, porque trocam pelos da cara furiosa. Cabo, folhas, babado e cauda são os do original.

`bash tools/models/folha-infernal/refazer.sh <original.glb>` faz a Folha Infernal (`Dragon_Flame_Eye`). O modelo veio quase
plano, como uma figura recortada. `corrigir.py` separa as três folhas da frente pelo degrau do relevo, curva cada uma em volta
de um miolo, cria a folha de trás e pinta o avesso e a brasa de dentro, que só aparecem quando ela abre. O contorno e a
pintura da frente são os do original. `ossos.py` dá a cada folha uma base, uma ponta e um caracol, para abrir e fechar.

A Dispara-ervilha-solar e a Emaranhapulta também têm `refazer.sh`, sem argumento: ele parte da versão cheia guardada no
primeiro commit. Na Solar, `alisar.mjs` achata antes o sulco em volta dos olhos.

`repintar.mjs` faz o modelo leve dos zumbis e de todas as plantas, menos a Carnívora: reduz a malha só pela forma, tira as agulhas e
dobras por onde o contorno preto vazava, abre um mapa de pintura novo, com poucos retalhos, e passa para ele as cores do
modelo cheio. Na Carnívora ele rasga a pintura dos chifres, e a redução simples já fica limpa. O número de triângulos de
cada uma está no `refazer.sh` dela.

`padronizar.py` é o último passo de todas as receitas: deixa a pintura em 1024 por 1024, enche o fundo que não é
usado (de longe ele vazava como linha preta) e, com `liso=3`, tira o chuvisco. A pintura da Carnívora já está assim; a
receita dela só refaz o modelo.

`bash tools/models/zumbi/refazer.sh <original.glb>` faz o zumbinho (`Happy_Zombie_Character`, em `public/battle/small`) e
`bash tools/models/gigante/refazer.sh <original.glb>` faz o gigante (`Zombie_Engineer_with_Toolbelt`). O original é uma
malha só: `preparar.py` separa as peças, fecha os cortes com carne e osso e distribui os ossos, sem mudar forma nem
pintura. Do zumbinho soltam-se a cabeça e o antebraço esquerdo; do gigante, só o tronco se separa das pernas e da ponta
da corda, que vinha fundida nele. Nas costas, o colete cobre a tinta clara que escorria do ombro. O que os
dois têm em comum está em `zumbi/corpo.py`. São 9 mil e 14 mil triângulos, e `zumbi/niveis.mjs` cria o contorno, com 3 mil.
Nos zumbis o `repintar.mjs` leva `soltas=sim`, para não colar no corpo as peças que caem.

`bash tools/models/zumbi-basico/refazer.sh` refaz o zumbi-básico a partir da primeira versão dele, no Git. `zumbi/mangas.mjs`
separa as mangas do paletó: numa malha só, a frente subia junto com os braços quando ele comia ou segurava algo.

`tools/models/balao/refazer.sh` faz o zumbi do balão (`Red_Angry_Zombie_Champion`): cintura e pernas novas, e o balão
vira uma esfera lisa com o desenho pintado. A inclinação do corpo é proposital. `tools/models/saltador/refazer.sh` faz o
saltador (`Zombie_With_Zombie_Letter_in_Hat`): a vara dá lugar a uma nova, solta e de dois
lados quase iguais, que passa por fora da cabeça, e o tênis de trás aponta para a frente.

`remendar.mjs` conserta a cor de um modelo já reduzido, triângulo a triângulo. Nenhuma receita usa mais: `repintar.mjs`
tomou o lugar dele.

`pintura.py` tem o que toda correção usa: abrir o original, achar o lugar de cada pixel no corpo, medir a
sombra, salvar e fotografar. Comece por ele na próxima planta.

O que um modelo precisa ter para entrar no jogo está em
[`docs/ARQUITETURA.md`](../../docs/ARQUITETURA.md#nova-planta).
