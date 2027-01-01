#!/usr/bin/env bash
# Refaz o zumbi do balão do jogo a partir do original do Meshy. Rode na raiz do projeto:
#   bash tools/models/balao/refazer.sh <original.glb>
set -euo pipefail
ORIGINAL="${1:?Informe o .glb original do Meshy}"
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
SAIDA=public/battle/balloon
TRABALHO="${TRABALHO:-$(mktemp -d)}"
"$BLENDER" -b --factory-startup --python-exit-code 3 -P tools/models/balao/preparar.py -- "$ORIGINAL" "$TRABALHO"
node tools/models/carnivora/montar.mjs "$TRABALHO" "$TRABALHO/pronto.glb"
mkdir -p "$SAIDA"
cp "$TRABALHO/pintura.jpg" "$SAIDA/body.jpg"
npm run -s model -- "$TRABALHO/pronto.glb" "$SAIDA/model.glb" 12000
node tools/models/remendar.mjs "$SAIDA/model.glb" "$TRABALHO"
node tools/models/zumbi/niveis.mjs "$SAIDA/model.glb" "$SAIDA/model.glb" 4500
"$BLENDER" -b --factory-startup --python-exit-code 3 -P tools/models/padronizar.py -- "$SAIDA"
