#!/usr/bin/env bash
# Refaz o Es-Garg-Ot do jogo a partir do original do Meshy. Rode na raiz do projeto:
#   bash tools/models/es-garg-ot/refazer.sh <original.glb>
set -euo pipefail
ORIGINAL="${1:?Informe o .glb original do Meshy}"
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
TRABALHO="${TRABALHO:-$(mktemp -d)}"
# peça, triângulos e o que mais o redutor precisa saber
faz() {
  local onde="$TRABALHO/$1" saida="public/battle/boss/$1"
  mkdir -p "$onde" "$saida"
  "$BLENDER" -b --factory-startup --python-exit-code 3 -P tools/models/es-garg-ot/preparar.py -- "$ORIGINAL" "$onde" "$1"
  node tools/models/carnivora/montar.mjs "$onde" "$onde/pronto.glb"
  node tools/models/repintar.mjs "$onde/pronto.glb" "$onde/pintura.jpg" "$saida" "$2" soltas=sim "${@:3}"
  npm run -s model -- "$saida/model.glb" "$saida/model.glb" 999999
  node tools/models/zumbi/niveis.mjs "$saida/model.glb" "$saida/model.glb"
  "$BLENDER" -b --factory-startup --python-exit-code 3 -P tools/models/padronizar.py -- "$saida"
}
faz corpo 17000 &
CORPO=$!
faz concha 9000 cracks="$TRABALHO/concha/rachas.jpg"
wait "$CORPO"
