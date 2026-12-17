# Plantilla de hallazgos e informe parcial

Usa esta estructura tal cual. Las rutas son relativas a la raíz del repo y cada ubicación lleva número de línea.

## Formato de un hallazgo

```markdown
### [A0X-N] <Título corto> — <Severidad> (<confirmado | dudoso>)

- **Categoría OWASP:** A0X <nombre de la categoría> (añade las categorías secundarias si aplican, p. ej. `A02 / A07`)
- **Severidad:** Crítica | Alta | Media | Baja | Informativo — <justificación en una frase>. Si es condicional, indícalo.
- **Ubicación:**
  - `ruta/al/fichero.ts:LÍNEA` (o rango `LÍNEA-LÍNEA`)
  - otras ubicaciones afectadas, si las hay
- **Evidencia:**
  ```ts
  // fragmento breve (máx. ~6 líneas) que demuestra el problema
  ```
- **Impacto / escenario de explotación:** qué puede hacer concretamente un atacante, con qué privilegios de partida y con qué petición o acción.
- **Recomendación:** corrección concreta (qué cambiar y dónde). Si hay alternativas, la preferida primero.
```

Reglas del formato:

- `N` es el orden dentro de la categoría (`A01-1`, `A01-2`…).
- La evidencia es código real del repo, no inventado ni parafraseado.
- El impacto describe un escenario ejecutable, no una consecuencia genérica.
- Si dos categorías comparten el mismo hallazgo, repórtalo **una vez** bajo la principal y cita la secundaria en el campo de categoría.
- No incluyas secretos reales, tokens ni contraseñas de usuarios reales. Las credenciales públicas del seed sí pueden citarse.

## Estructura del informe parcial

```markdown
# Informe OWASP — <ruta del paquete> — <categorías revisadas>

**Alcance y método:** qué se revisó y cómo (ficheros leídos, `npm audit` ejecutado o no).
**Limitaciones:** ficheros que no se pudieron leer (hooks, permisos), comandos no ejecutados, lo que queda sin verificar.

## Resumen por severidad

| # | Severidad | Categoría | Hallazgo |
|---|-----------|-----------|----------|
| 1 | Crítica | A02 | … |

(ordenado de más a menos grave)

## Hallazgos

(un bloque con el formato de arriba por cada hallazgo, ordenados de más a menos grave)

## Categorías sin hallazgos

- A0X <nombre>: sin hallazgos confirmados. Qué se comprobó para llegar a esa conclusión.

## Aspectos correctos

- Lo que está bien resuelto y no debería tocarse, con su ubicación.

## Observaciones fuera de mi alcance

- Cosas que pertenecen a categorías de otro revisor (breve, con ubicación).
```
