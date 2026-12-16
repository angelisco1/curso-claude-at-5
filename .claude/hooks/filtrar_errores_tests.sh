#!/usr/bin/env bash
# Ejecutor de tests que filtra la salida (lo invoca el hook filtrar_salida_tests.sh).
# Uso: filtrar_errores_tests.sh '<comando de tests>'
#
# Ejecuta el comando, guarda toda la salida (stdout + stderr) en un fichero temporal y
# solo imprime lo que le interesa al agente:
#   - Si hay fallos: los bloques de error (desde la primera cabecera "FAIL" / "Failed Tests"
#     / "Unhandled Errors" hasta el final, que incluye el resumen).
#   - Si todo pasa: solo las líneas de resumen (Test Files, Tests, Duration).
#   - Si falla pero no reconoce ningún bloque de error: la salida completa (no se pierde nada).
# El código de salida del comando original se conserva siempre.

# Primera línea que marca el inicio de los bloques de error de vitest
PATRON_INICIO_ERRORES='^ *FAIL |Failed (Tests|Suites) [0-9]+|Unhandled (Errors|Rejections?)'
PATRON_RESUMEN='^ *(Test Files|Tests|Duration) '

quitar_colores() {
  sed -E $'s/\x1b\\[[0-9;]*[A-Za-z]//g'
}

main() {
  local comando="$1"
  local salida
  salida=$(mktemp)
  trap 'rm -f "$salida"' EXIT

  bash -c "$comando" 2>&1 | quitar_colores > "$salida"
  local codigo=${PIPESTATUS[0]}

  local total
  total=$(wc -l < "$salida" | tr -d ' ')

  local primera_linea_error
  primera_linea_error=$(grep -nE -m1 "$PATRON_INICIO_ERRORES" "$salida" | cut -d: -f1)

  if [ -n "$primera_linea_error" ]
  then
    local filtrado
    filtrado=$(tail -n +"$primera_linea_error" "$salida")
    local mostradas
    mostradas=$(wc -l <<< "$filtrado" | tr -d ' ')
    echo "[hook filtrar_errores_tests] Salida filtrada: solo los bloques de error ($mostradas de $total líneas). Para ver la salida completa, antepón TESTS_SIN_FILTRO=1 al comando."
    echo
    echo "$filtrado"
  elif [ "$codigo" -eq 0 ]
  then
    echo "[hook filtrar_errores_tests] Todos los tests pasan. Salida resumida ($total líneas originales)."
    echo
    local resumen
    resumen=$(grep -E "$PATRON_RESUMEN" "$salida")
    if [ -n "$resumen" ]
    then
      echo "$resumen"
    else
      tail -n 10 "$salida"
    fi
  else
    # Falla, pero no es un fallo de test reconocible (error de configuración, crash...): salida íntegra
    cat "$salida"
  fi

  exit "$codigo"
}

main "$@"
