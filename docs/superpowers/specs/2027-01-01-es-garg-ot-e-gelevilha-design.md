# Es-Garg-Ot e Gelevilha

Desenho aprovado em 2027-01-01.

## Por quê

A fase 10 fecha o capítulo e precisa de um chefão de verdade. O Es-Garg-Ot entra na quarta bandeira, no lugar do
segundo gigante. A Gelevilha é a primeira ervilha que atrasa os zumbis.

## Es-Garg-Ot

- Muita vida e muito lento. Ocupa duas fileiras e, de tempos em tempos, desliza para outro par.
- Esmaga toda planta por cima da qual passa, até Noz e Cacto enterrado. Por onde passa fica gosma, que fere as
  plantas aos poucos e seca em 12 segundos.
- Cuspe: uma onda de gosma de 4 quadrados nas duas fileiras. Fere, mas não mata uma planta inteira.
- Giro: esconde-se na concha, gira, dispara, esmaga a primeira planta de cada fileira e volta em um salto.
- Com 20% da vida, os ataques ficam quase duas vezes mais rápidos.
- A concha racha em três etapas. Tiros que perfuram causam o dobro de dano.
- O cortador de grama tira um bom pedaço da vida, mas não o derruba. A Carnívora só morde.
- Derrota: a concha explode e ele foge de ré, de cueca.

## Gelevilha

20 de dano, 175 de sol. Cada tiro deixa o zumbi lento. Depois de 9 disparos, o seguinte congela como a Alfaceberg.

## Caminhos considerados

1. **Ator próprio para o boss, com regras próprias** (escolhido). Os movimentos dos outros zumbis dependem de
   pernas, que ele não tem.
2. Usar o ator dos zumbis com um corpo diferente. Menos código, mas o passo, o golpe e a queda sairiam errados.
3. Animar tudo no Blender e só tocar clipes. Não acompanha o ritmo das regras, que muda com o frio e com a fúria.

Os gestos do boss são poses calculadas pela etapa do ataque (`act`), que vem das regras.

## O que não entra

Invocar outros zumbis, atacar quem está atrás dele e fases novas.

## Como ficou depois da simulação

Com 6.000 de vida ele caía em 45 segundos. Ficou com 16.000, um ataque a cada 6 segundos e mais dois cactos na esteira: a
luta dura de 1 a 2 minutos, ele leva cerca de 11 plantas e a fase 10 continua vencível em todos os sorteios do teste.
