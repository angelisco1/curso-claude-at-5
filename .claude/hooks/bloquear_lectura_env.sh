#!/usr/bin/env bash
# Hook PreToolUse: impide leer ficheros de entorno (.env, .env.development, .env.local...).
# Recibe el JSON del evento por stdin. Si detecta un acceso a un .env, sale con
# código 2 y el mensaje de stderr se le devuelve a Claude. Si no, sale con 0.

# Ficheros de plantilla sin secretos que sí se permiten
EXCEPCIONES='\.env\.(example|sample|template)'

# Token ".env" o ".env.<sufijo>" delimitado por caracteres que no formen parte de un nombre
PATRON_ENV='(^|[^[:alnum:]_.-])\.env(\.[[:alnum:]_.-]+)?([^[:alnum:]_.-]|$)'

extraer_candidatos() {
  local entrada="$1"
  local herramienta
  herramienta=$(jq -r '.tool_name // empty' <<< "$entrada")

  case "$herramienta" in
    Bash)
      jq -r '.tool_input.command // empty' <<< "$entrada"
      ;;
    Glob)
      jq -r '[.tool_input.pattern, .tool_input.path] | map(select(. != null)) | join("\n")' <<< "$entrada"
      ;;
    Grep)
      jq -r '[.tool_input.path, .tool_input.glob] | map(select(. != null)) | join("\n")' <<< "$entrada"
      ;;
    *)
      jq -r '[.tool_input.file_path, .tool_input.notebook_path, .tool_input.path] | map(select(. != null)) | join("\n")' <<< "$entrada"
      ;;
  esac
}

apunta_a_env() {
  local texto="$1"
  local limpio
  limpio=$(sed -E "s/$EXCEPCIONES//g" <<< "$texto")
  grep -Eq "$PATRON_ENV" <<< "$limpio"
}

main() {
  local entrada
  entrada=$(cat)

  local candidatos
  candidatos=$(extraer_candidatos "$entrada")

  if apunta_a_env "$candidatos"
  then
    echo "Bloqueado: no está permitido acceder a ficheros .env (pueden contener secretos)." >&2
    exit 2
  fi

  exit 0
}

main
