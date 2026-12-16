#!/usr/bin/env bash
# Hook PreToolUse (Bash): el script de seed borra la tabla vendehumos y reinserta los datos
# de ejemplo, así que antes de ejecutarlo se le pide confirmación al usuario.
# Recibe el JSON del evento por stdin. Si el comando lanza el seed, responde con
# permissionDecision "ask"; si no, sale con 0 sin decidir nada.

ESPACIO='[[:space:]]'
FIN="(${ESPACIO}|[;&|)]|\$)"

# npm|pnpm|bun run seed (admite flags y argumentos entre medias), y yarn [run] seed
PATRON_GESTOR="(^|[;&|(]|${ESPACIO})(npm|pnpm|bun)${ESPACIO}+(run|run-script)${ESPACIO}+([^;&|]*${ESPACIO})?seed${FIN}"
PATRON_YARN="(^|[;&|(]|${ESPACIO})yarn${ESPACIO}+(run${ESPACIO}+)?seed${FIN}"

# node scripts/seed.js (con o sin extensión, con ruta relativa o absoluta)
PATRON_NODE="(^|[;&|(]|${ESPACIO})node${ESPACIO}+([^;&|]*${ESPACIO})?([^;&|[:space:]]*/)?scripts/seed(\.js)?${FIN}"

lanza_seed() {
  local comando="$1"
  grep -Eq "$PATRON_GESTOR" <<< "$comando" ||
    grep -Eq "$PATRON_YARN" <<< "$comando" ||
    grep -Eq "$PATRON_NODE" <<< "$comando"
}

main() {
  local entrada
  entrada=$(cat)

  local comando
  comando=$(jq -r '.tool_input.command // empty' <<< "$entrada")

  if lanza_seed "$comando"
  then
    jq -n '{
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "ask",
        permissionDecisionReason: "El seed BORRA todos los datos de la tabla vendehumos y los reinicializa con los datos de ejemplo. ¿Quieres ejecutarlo?"
      }
    }'
  fi

  exit 0
}

main
