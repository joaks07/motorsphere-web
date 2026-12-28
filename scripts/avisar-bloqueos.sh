#!/usr/bin/env bash
# ════════════════════════════════════════════════════════════════════════════
#  Deja en un issue lo que los scripts de datos no se atrevieron a escribir.
#
#  Uso: bash scripts/avisar-bloqueos.sh [propuesta.md] [resultados.log]
#  Lee la sección «Bloqueadas» de la propuesta de clasificaciones y las líneas
#  «✗» de resultados-por-carrera. Si hay algo, abre el issue «Datos que no
#  cuadran» o, si ya está abierto, le añade un comentario: un solo issue, no
#  uno por hora. Sin nada que contar, no hace nada.
#
#  Necesita GH_TOKEN con permiso issues: write.
# ════════════════════════════════════════════════════════════════════════════
set -u
PROPUESTA="${1:-propuesta.md}"
LOG="${2:-resultados.log}"
TITULO="Datos que no cuadran"

CUERPO=""
if [ -f "$PROPUESTA" ]; then
  # Desde «## Bloqueadas» hasta el siguiente encabezado.
  BLOQUEADAS=$(awk '/^## Bloqueadas/{f=1;next} /^## /{f=0} f' "$PROPUESTA" | sed '/^$/d')
  [ -n "$BLOQUEADAS" ] && CUERPO+=$'### Clasificaciones bloqueadas\n'"$BLOQUEADAS"$'\n\n'
fi
if [ -f "$LOG" ]; then
  MAL=$(grep -A6 '^✗' "$LOG")
  [ -n "$MAL" ] && CUERPO+=$'### Resultados por carrera que no cuadran\n```\n'"$MAL"$'\n```\n\n'
fi
[ -z "$CUERPO" ] && { echo "Nada que avisar."; exit 0; }

CUERPO+="Lo de arriba no se ha escrito: la app sigue con los datos anteriores de esas series. Ejecución: ${GITHUB_SERVER_URL:-}/${GITHUB_REPOSITORY:-}/actions/runs/${GITHUB_RUN_ID:-}"
echo "$CUERPO"

NUM=$(gh issue list --state open --search "in:title \"$TITULO\"" --json number,title --jq ".[] | select(.title == \"$TITULO\") | .number" | head -1)
if [ -n "$NUM" ]; then
  gh issue comment "$NUM" --body "$CUERPO"
else
  gh issue create --title "$TITULO" --body "$CUERPO"
fi
