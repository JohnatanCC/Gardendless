#!/usr/bin/env bash
# Refaz o Girassol do jogo a partir do original do Meshy. Rode na raiz do projeto:
#   bash tools/models/girassol/refazer.sh <original.glb>
set -euo pipefail
ORIGINAL="${1:?Informe o .glb original do Meshy}"
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
AQUI=tools/models/girassol
SAIDA=public/plants/girassol
TRABALHO="${TRABALHO:-$(mktemp -d)}"
roda() { "$BLENDER" -b --factory-startup --python-exit-code 3 -P "$AQUI/$1" -- "${@:2}"; }
roda corrigir.py "$ORIGINAL" "$TRABALHO"
roda ossos.py "$TRABALHO"
roda animacoes.py "$TRABALHO"
node tools/models/carnivora/montar.mjs "$TRABALHO" "$TRABALHO/pronto.glb"
mkdir -p "$SAIDA"
node tools/models/repintar.mjs "$TRABALHO/pronto.glb" "$TRABALHO/pintura.jpg" "$SAIDA" 22000
npm run -s model -- "$SAIDA/model.glb" "$SAIDA/model.glb" 999999
"$BLENDER" -b --factory-startup --python-exit-code 3 -P tools/models/padronizar.py -- "$SAIDA"
