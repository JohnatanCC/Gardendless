#!/usr/bin/env bash
# Refaz a Emaranhapulta do jogo a partir da versão cheia, guardada no primeiro commit. Rode na raiz do projeto:
#   bash tools/models/emaranhalga-lancadora/refazer.sh
set -euo pipefail
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
CHEIO=dbc588c
SAIDA=public/plants/emaranhalga-lancadora
TRABALHO="${TRABALHO:-$(mktemp -d)}"
git show "$CHEIO:$SAIDA/model.glb" > "$TRABALHO/cheio.glb"
git show "$CHEIO:$SAIDA/body.jpg" > "$TRABALHO/pintura.jpg"
node tools/models/repintar.mjs "$TRABALHO/cheio.glb" "$TRABALHO/pintura.jpg" "$SAIDA" 23000 encolher=raizes:0.78
npm run -s model -- "$SAIDA/model.glb" "$SAIDA/model.glb" 999999
"$BLENDER" -b --factory-startup --python-exit-code 3 -P tools/models/padronizar.py -- "$SAIDA"
