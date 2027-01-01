# Gardendless

Um jardim 3D cartoon que cresce com a minha coleção de plantas.

Feito com React, TypeScript, React Three Fiber e Three.js.

## Rodar

Precisa do [Node.js](https://nodejs.org) 22.13 ou mais novo.

```bash
npm install
npm run dev
```

Depois, abra o endereço que aparecer no terminal (normalmente `http://localhost:5173`).

| Comando           | Para que serve                                  |
| ----------------- | ----------------------------------------------- |
| `npm run dev`     | Abre o jogo e atualiza sozinho a cada mudança   |
| `npm run build`   | Gera a versão final na pasta `dist`             |
| `npm run preview` | Abre a versão final                             |
| `npm run check`   | Confere tipos, organização das camadas e testes |
| `npm run format`  | Arruma a formatação                             |
| `npm run model`   | Deixa o modelo de uma planta leve para o jogo   |

## Como jogar

- Escolha a planta na moldura, clicando nela ou nas teclas **1, 2, 3...**
- Clique em um quadrado livre para levar a planta até lá.
- Clique na planta escolhida para fazer carinho.
- Arraste para girar a câmera e use a roda do mouse para aproximar.

### No menu

- **Jogar** leva ao cemitério das fases. As vencidas têm estrela, e as outras só mostram a sombra de quem estreia.
- **Jardim** e **Almanaque** abrem direto. O vaso de flor liga e desliga o som.

### Na batalha

- Clique em **Jogar** e escolha a lápide de uma das 10 fases e até 5 plantas para levar. Na 10, elas chegam por uma esteira.
- Escolha a carta com um clique ou nas teclas **1, 2, 3...** e clique em um quadrado para plantar.
  **Esc** ou o botão direito devolvem a carta.
- A **pá** (tecla **P**) arranca uma planta, sem devolver o sol.
- Passe o mouse nos sóis, ou toque neles, para recolher. É com eles que se planta.
- Não deixe nenhum zumbi chegar à casa. Cada fileira tem um cortador de grama que liga sozinho e leva
  todos os zumbis dela, mas só uma vez.

### No almanaque

- Clique em **Almanaque** no jardim. As plantas ficam no jardim de dia, e os zumbis, no cemitério à noite.
- Arraste para girar o personagem e clique nele: a planta ganha carinho, e o zumbi, uma ervilha.
- Os botões mostram o ataque de cada planta e o truque de cada zumbi. As setas do teclado passam de um para o outro.
- Clique também no cenário: lápides, abóboras, árvores e casa respondem.

O jardim e as fases vencidas ficam salvos no navegador.

## Documentos

- [`docs/IDEIAS.md`](docs/IDEIAS.md): a visão do jogo, as ideias discutidas e o caminho sugerido.
- [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md): como o código se organiza e como criar plantas,
  cenários e interações.

## Pastas

```
public/     modelos, pinturas, sons, músicas e fonte
src/
  core/     ferramentas gerais
  domain/   regras do jogo, sem 3D
  engine/   motor: visual, animação, água, som
  content/  plantas, cenários e interações
  state/    estado do jogo e ações
  scene/    cena 3D em React
  ui/       HUD
modelos/    arquivos para refazer a Carnívora
tools/      scripts que geram os sons e prepararam os modelos
docs/       ideias e arquitetura
```

## Créditos

Projeto pessoal, de fã, sem fins comerciais. O design das plantas é de Plants vs. Zombies, da EA e
da PopCap. Modelos feitos no Meshy; sons, HUD e cenário são próprios. A fonte é a
[Lilita One](https://fonts.google.com/specimen/Lilita+One), de Juan Montoreano, com licença livre
([OFL](public/fonts/OFL.txt)).
