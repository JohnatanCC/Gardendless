#!/usr/bin/env bash
# Refaz o gigante do jogo a partir do original do Meshy. Rode na raiz do projeto:
#   bash tools/models/gigante/refazer.sh <original.glb>
set -euo pipefail
ORIGINAL="${1:?Informe o .glb original do Meshy}"
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
SAIDA=public/battle/giant
TRABALHO="${TRABALHO:-$(mktemp -d)}"
"$BLENDER" -b --factory-startup --python-exit-code 3 -P tools/models/gigante/preparar.py -- "$ORIGINAL" "$TRABALHO"
node tools/models/carnivora/montar.mjs "$TRABALHO" "$TRABALHO/pronto.glb"
node tools/models/repintar.mjs "$TRABALHO/pronto.glb" "$TRABALHO/pintura.jpg" "$SAIDA" 15000 soltas=sim
npm run -s model -- "$SAIDA/model.glb" "$SAIDA/model.glb" 999999
node tools/models/zumbi/niveis.mjs "$SAIDA/model.glb" "$SAIDA/model.glb"
"$BLENDER" -b --factory-startup --python-exit-code 3 -P tools/models/padronizar.py -- "$SAIDA"
