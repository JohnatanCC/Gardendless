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

O jardim fica salvo no navegador.

## Documentos

- [`docs/IDEIAS.md`](docs/IDEIAS.md): a visão do jogo, as ideias discutidas e o caminho sugerido.
- [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md): como o código se organiza e como criar plantas,
  cenários e interações.

## Pastas

```
public/     modelos, pinturas, sons e fonte
src/
  core/     ferramentas gerais
  domain/   regras do jogo, sem 3D
  engine/   motor: visual, animação, água, som
  content/  plantas, cenários e interações
  state/    estado do jogo e ações
  scene/    cena 3D em React
  ui/       HUD
tools/      scripts que geram os sons e prepararam os modelos
docs/       ideias e arquitetura
```

## Créditos

Projeto pessoal, de fã, sem fins comerciais. O design das plantas é de Plants vs. Zombies, da EA e
da PopCap. Modelos feitos no Meshy; sons, HUD e cenário são próprios. A fonte é a
[Lilita One](https://fonts.google.com/specimen/Lilita+One), de Juan Montoreano, com licença livre
([OFL](public/fonts/OFL.txt)).
