#!/usr/bin/env bash
# Refaz o zumbi-básico do jogo a partir da primeira versão dele, guardada no Git. Rode na raiz do projeto:
#   bash tools/models/zumbi-basico/refazer.sh
set -euo pipefail
ANTES=4fb9322
SAIDA="${SAIDA:-public/battle/zombie}"
TRABALHO="${TRABALHO:-$(mktemp -d)}"
git show "$ANTES:public/battle/zombie/model.glb" > "$TRABALHO/antes.glb"
mkdir -p "$SAIDA"
git show "$ANTES:public/battle/zombie/body.jpg" > "$SAIDA/body.jpg"
node tools/models/zumbi/mangas.mjs "$TRABALHO/antes.glb" "$TRABALHO/solto.glb"
node tools/models/zumbi/niveis.mjs "$TRABALHO/solto.glb" "$SAIDA/model.glb"
