#!/usr/bin/env bash
# Refaz a Batata-mina do jogo a partir do original do Meshy. Rode na raiz do projeto:
#   bash tools/models/duplaervilha/refazer.sh <original.glb>
set -euo pipefail
ORIGINAL="${1:?Informe o .glb original do Meshy}"
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
AQUI=tools/models/duplaervilha
SAIDA=public/plants/duplaervilha
TRABALHO="${TRABALHO:-$(mktemp -d)}"
roda() { "$BLENDER" -b --factory-startup --python-exit-code 3 -P "$AQUI/$1" -- "${@:2}"; }
roda corrigir.py "$ORIGINAL" "$TRABALHO"
roda ossos.py "$TRABALHO"
roda animacoes.py "$TRABALHO"
node tools/models/carnivora/montar.mjs "$TRABALHO" "$TRABALHO/pronto.glb"
mkdir -p "$SAIDA"
cp "$TRABALHO/pintura.jpg" "$SAIDA/body.jpg"
npm run -s model -- "$TRABALHO/pronto.glb" "$SAIDA/model.glb" 16000
node tools/models/remendar.mjs "$SAIDA/model.glb" "$TRABALHO"
"$BLENDER" -b --factory-startup --python-exit-code 3 -P tools/models/padronizar.py -- "$SAIDA"
