#!/usr/bin/env bash
# Refaz o zumbinho do jogo a partir do original do Meshy. Rode na raiz do projeto:
#   bash tools/models/zumbi/refazer.sh <original.glb>
set -euo pipefail
ORIGINAL="${1:?Informe o .glb original do Meshy}"
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
SAIDA=public/battle/small
TRABALHO="${TRABALHO:-$(mktemp -d)}"
"$BLENDER" -b --factory-startup --python-exit-code 3 -P tools/models/zumbi/preparar.py -- "$ORIGINAL" "$TRABALHO"
node tools/models/carnivora/montar.mjs "$TRABALHO" "$TRABALHO/pronto.glb"
node tools/models/repintar.mjs "$TRABALHO/pronto.glb" "$TRABALHO/pintura.jpg" "$SAIDA" 10000 soltas=sim alcance=0.004
npm run -s model -- "$SAIDA/model.glb" "$SAIDA/model.glb" 999999
node tools/models/zumbi/niveis.mjs "$SAIDA/model.glb" "$SAIDA/model.glb"
"$BLENDER" -b --factory-startup --python-exit-code 3 -P tools/models/padronizar.py -- "$SAIDA"
