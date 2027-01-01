#!/usr/bin/env bash
# Refaz a Noz do jogo a partir do original do Meshy. Rode na raiz do projeto:
#   bash tools/models/noz/refazer.sh <original.glb>
set -euo pipefail
ORIGINAL="${1:?Informe o .glb original do Meshy}"
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
AQUI=tools/models/noz
SAIDA=public/plants/noz
TRABALHO="${TRABALHO:-$(mktemp -d)}"
roda() { "$BLENDER" -b --factory-startup --python-exit-code 3 -P "$AQUI/$1" -- "${@:2}"; }
roda corrigir.py "$ORIGINAL" "$TRABALHO"
roda ossos.py "$TRABALHO"
roda animacoes.py "$TRABALHO"
node tools/models/carnivora/montar.mjs "$TRABALHO" "$TRABALHO/pronto.glb"
mkdir -p "$SAIDA"
cp "$TRABALHO/pintura.jpg" "$SAIDA/body.jpg"
cp "$TRABALHO/rachas.jpg" "$SAIDA/cracks.jpg"
npm run -s model -- "$TRABALHO/pronto.glb" "$SAIDA/model.glb" 12000
"$BLENDER" -b --factory-startup --python-exit-code 3 -P tools/models/padronizar.py -- "$SAIDA"
