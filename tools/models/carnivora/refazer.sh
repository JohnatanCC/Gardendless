#!/usr/bin/env bash
# Refaz public/plants/carnivora/model.glb. Rode na raiz do projeto, depois de mexer nas animações.
set -euo pipefail
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
AQUI=tools/models/carnivora
TRABALHO="$(mktemp -d)"
trap 'rm -rf "$TRABALHO"' EXIT
"$BLENDER" -b --factory-startup --python-exit-code 3 -P $AQUI/ossos.py -- modelos/carnivora/partes.npz "$TRABALHO"
"$BLENDER" -b --factory-startup --python-exit-code 3 -P $AQUI/animacoes.py -- "$TRABALHO"
node $AQUI/montar.mjs "$TRABALHO" "$TRABALHO/pronto.glb"
npm run -s model -- "$TRABALHO/pronto.glb" public/plants/carnivora/model.glb 24000
