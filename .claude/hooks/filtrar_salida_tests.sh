#!/usr/bin/env bash
# Hook PreToolUse (Bash): detecta cuándo se ejecutan los tests (npm test, npm run test,
# pnpm/yarn/bun test, npx vitest...) y reescribe el comando para que pase por
# filtrar_errores_tests.sh, de modo que al agente solo le lleguen los bloques de error
# y no las líneas de los tests que pasan (ahorro de tokens).
# También detecta los tests dentro de comandos compuestos (cd x && npm test, npm test 2>&1 | tail,
# npm run build; npm test...): en ese caso se envuelve el comando entero, y si todo pasa solo se
# muestra el resumen de los tests (la salida de los demás tramos se pierde; si hace falta verla,
# TESTS_SIN_FILTRO=1).
# Recibe el JSON del evento por stdin. Si el comando no es una ejecución de tests, sale
# con 0 sin tocar nada. Para saltarse el filtro: TESTS_SIN_FILTRO=1 npm test
#
# Por qué PreToolUse y no PostToolUse: cuando los tests fallan el comando sale con código
# != 0 y Claude Code dispara PostToolUseFailure, que no puede reemplazar la salida
# (solo añadir contexto). Reescribiendo el comando antes de ejecutarlo funciona igual
# con tests que pasan y con tests que fallan, y el código de salida se conserva.

DIR_HOOKS=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
EJECUTOR="$DIR_HOOKS/filtrar_errores_tests.sh"

ESPACIO='[[:space:]]'
# Asignaciones de variables de entorno opcionales al principio (CI=1 npm test)
PREFIJO="^${ESPACIO}*([A-Za-z_][A-Za-z0-9_]*=[^[:space:]]*${ESPACIO}+)*"
FIN="(${ESPACIO}|\$)"

PATRON_GESTOR="${PREFIJO}(npm|pnpm|bun)${ESPACIO}+(run${ESPACIO}+)?(test|t)${FIN}"
PATRON_YARN="${PREFIJO}yarn${ESPACIO}+(run${ESPACIO}+)?test${FIN}"
PATRON_VITEST="${PREFIJO}(npx${ESPACIO}+|pnpm${ESPACIO}+exec${ESPACIO}+|bunx${ESPACIO}+|yarn${ESPACIO}+)?vitest${FIN}"

# Modo watch: no termina nunca, no se puede filtrar
PATRON_WATCH="(^|${ESPACIO})(--watch|-w|watch)(${ESPACIO}|\$)"
# Redirecciones a ficheros, entrada redirigida o sustituciones de comandos: la salida no llegaría
# al filtro (o el comando no se puede envolver con seguridad), así que no se toca
PATRON_NO_ENVOLVIBLE='[<>`]|\$\('

es_ejecucion_de_tests() {
  local comando="$1"
  local simple
  simple=$(sed -E 's/[0-9]?>&[0-9]//g' <<< "$comando")

  grep -Eq "$PATRON_NO_ENVOLVIBLE" <<< "$simple" && return 1
  grep -Eq "$PATRON_WATCH" <<< "$simple" && return 1
  grep -Eq "(^|${ESPACIO})TESTS_SIN_FILTRO=" <<< "$simple" && return 1

  # Un tramo por línea (separadores: ; & | y saltos de línea) y se busca el comando de tests
  # al principio de alguno de ellos
  local tramos
  tramos=$(sed -E 's/[;&|]+/\n/g' <<< "$simple")

  grep -Eq "$PATRON_GESTOR" <<< "$tramos" ||
    grep -Eq "$PATRON_YARN" <<< "$tramos" ||
    grep -Eq "$PATRON_VITEST" <<< "$tramos"
}

# Entrecomilla un texto con comillas simples (válido en bash y zsh)
entrecomillar() {
  local texto="$1"
  local comilla="'"
  local barra='\'
  printf "'%s'" "${texto//$comilla/$comilla$barra$comilla$comilla}"
}

main() {
  local entrada
  entrada=$(cat)

  local comando
  comando=$(jq -r '.tool_input.command // empty' <<< "$entrada")

  if [ -n "$comando" ] && es_ejecucion_de_tests "$comando"
  then
    local nuevo_comando
    nuevo_comando="$(entrecomillar "$EJECUTOR") $(entrecomillar "$comando")"

    jq -n --argjson entrada "$entrada" --arg comando "$nuevo_comando" '{
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        updatedInput: ($entrada.tool_input | .command = $comando)
      }
    }'
  fi

  exit 0
}

main
