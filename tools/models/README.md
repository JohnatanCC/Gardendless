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

A pasta `carnivora` é diferente: ela **roda sozinha**. `bash tools/models/carnivora/refazer.sh` refaz
o modelo do jogo a partir de `modelos/carnivora/partes.npz` (precisa do Blender). Os movimentos ficam
em `animacoes.py` e os ossos em `ossos.py`.

O que um modelo precisa ter para entrar no jogo está em
[`docs/ARQUITETURA.md`](../../docs/ARQUITETURA.md#nova-planta).
