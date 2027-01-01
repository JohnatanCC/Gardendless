# Carregamento na abertura e menu em 3D

## Por quê

Cada troca de fase travava de 1,7 a 1,9 segundo, mesmo repetindo a mesma fase, porque a tela 3D inteira era jogada
fora e criada de novo. O jogo também não tinha uma tela de entrada.

## O que muda

- Uma tela 3D e um motor de som só, do começo ao fim. Trocar de lugar troca o mundo, e não a tela.
- Na abertura, uma tela de espera leve baixa e prepara plantas, zumbis e sons, com uma barra de progresso real. As
  músicas continuam tocando do arquivo aos poucos.
- Toda troca de lugar passa por uma cortina, que só abre quando o lugar novo está pronto e andando liso.
- Menu em 3D: lápide com Jogar, Jardim e Almanaque, árvore com a placa do jogo, casinha e plantas vivas.
- Jogar abre o cemitério das fases: dez lápides, com a silhueta do zumbi que estreia em cada uma. As vencidas ganham
  cor e estrela. Nenhuma fase fica trancada.
- A barra de progresso é um gramado: plantas brotam na esquerda, zumbis chegam pela direita e o gigante fecha os 100%.
- Em tela ultrawide o jogo para em 16:9, com plantas de dia na lateral esquerda e zumbis de noite na direita.
- Só entra o que já existe no jogo: nada de botões de "em breve".

## Caminhos considerados

- **Menu desenhado em 2D:** aparece na hora e serve de tela de espera, mas não mostra as plantas vivas.
- **Menu em 3D (escolhido pela pessoa):** mais vivo; pede uma tela de espera antes dele.
