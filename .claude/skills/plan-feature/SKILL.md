---
name: plan-feature
description: Genera un plan de implementación en Markdown (carpeta plans/) para una nueva funcionalidad, un bug, un refactor u otra tarea de desarrollo, a partir de una plantilla. Úsala cuando el usuario pida "planifica", "haz un plan para", "plan de implementación", "cómo abordarías esta issue" o quiera preparar el trabajo antes de programarlo. Solo planifica: no escribe código de la aplicación.
argument-hint: <nº de issue> <descripción de la funcionalidad o bug>
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(date:*), Bash(ls:*), Bash(mkdir:*), Bash(git branch:*), Bash(git log:*), Bash(git status:*), mcp__slack__slack_post_message
---

# plan-feature

Genera un plan de implementación guardado en `plans/` en la raíz del proyecto. **Solo planificas**: no modificas código de la aplicación, no creas la rama git y no haces commits.

Petición del usuario: $ARGUMENTS

## Convención de nombres

- **Fichero del plan**: `plans/<yyyyMMdd>-<num_issue>-<breve_descripcion>.md`
- **Nombre de rama git**: el mismo nombre **sin la fecha**: `<num_issue>-<breve_descripcion>`. Va escrito en la sección *Metadatos* del plan, para que quien implemente use ese nombre al crear la rama.

Ejemplo: `plans/20261215-42-paginar-listado-vendehumos.md` → rama `42-paginar-listado-vendehumos`.

Reglas:

- `<yyyyMMdd>`: fecha de hoy, obtenida con `date +%Y%m%d` (no la supongas).
- `<num_issue>`: solo el número, sin `#`. Si el usuario no lo ha dado, pregúntalo con `AskUserQuestion` antes de seguir. Si dice que no hay issue, usa `0` y anótalo como decisión en el plan.
- `<breve_descripcion>`: 3-6 palabras en `kebab-case`, minúsculas, sin tildes ni `ñ` (`ñ` → `n`), sin caracteres especiales, máximo ~50 caracteres. Empieza por el verbo o el objeto (`paginar-listado-vendehumos`, `fix-id-invalido-404`).

## Pasos

1. **Entender la petición.** Identifica el tipo (feature, bugfix, refactor, docs, chore) y el objetivo. Resuelve número de issue y fecha (ver arriba).

2. **Explorar el código (solo lectura).** Lo justo para planificar con realismo:
   - Lee el `CLAUDE.md` del proyecto: arquitectura, capas, convenciones y decisiones a respetar. El plan debe cumplirlas.
   - Lee la documentación de `docs/` que `CLAUDE.md` indique para el caso (p. ej. `docs/api/api-pagination.md` si hay paginación).
   - Localiza con `Glob`/`Grep` el código que se va a tocar o copiar como patrón (rutas, middlewares, controllers, services, repositories, models) y los tests existentes en `tests/<capa>/` para seguir su estilo.
   - Si es un bug, localiza la causa probable y descríbela en el contexto; no la arregles.

3. **Comprobar que no hay duplicados.** Haz `ls plans/` (si existe). Si ya hay un plan con la misma issue, avisa al usuario y pregúntale si lo sustituyes o creas otro. No sobrescribas un plan sin confirmación.

4. **Leer la plantilla** `assets/template.md` (junto a este `SKILL.md`) y **rellenarla** manteniendo todas sus secciones y su orden:
   1. Metadatos · 2. Tarea · 3. Contexto · 4. Alcance · 5. Lista de tareas · 6. Criterios de aceptación · 7. Dudas y decisiones.

5. **Guardar** el plan en `plans/<yyyyMMdd>-<num_issue>-<breve_descripcion>.md` (crea `plans/` si no existe con `mkdir -p plans`).

6. **Responder al usuario** con: ruta del plan, nombre de rama propuesto, nº de tareas y estimación total, y las dudas pendientes que necesitan su respuesta. No pegues el plan entero en la respuesta.

7. **Avisar por Slack.** Con el plan ya guardado, publica un mensaje en el canal `curso-cc5` (ID `C0CT545TW3T`) con la herramienta `mcp__slack__slack_post_message` (`channel_id`: `C0CT545TW3T`). Si la herramienta no está disponible (p. ej. aparece diferida), cárgala antes con `ToolSearch` (`select:mcp__slack__slack_post_message`). El mensaje, breve y en español, incluye: issue, ruta del plan, rama propuesta, nº de tareas con la estimación total y cuántas dudas quedan pendientes de respuesta. Ejemplo:

   ```
   📝 Plan listo: issue #12 — plans/20261215-12-autenticacion-jwt.md
   Rama propuesta: 12-autenticacion-jwt · 9 tareas (~90 min) · 2 dudas pendientes
   ```

   Si el envío falla (token, canal, permisos), no falles el plan: dilo en la respuesta al usuario y sigue. Este aviso es lo último que haces.

## Cómo rellenar cada sección

- **Metadatos**: nombre del plan, rama git, issue, tipo, fecha, estado (`borrador`), metodología (TDD, un commit por tarea), capas afectadas y estimación total (nº de tareas · minutos).
- **Tarea**: 2-4 frases sobre el resultado esperado, no sobre la implementación.
- **Contexto**: por qué hace falta y qué hay hoy en el código, citando ficheros reales con su ruta. En bugs: pasos para reproducir, resultado actual y esperado.
- **Alcance**: lista de lo que entra y, explícitamente, lo que **no** entra (para frenar el scope creep).
- **Lista de tareas** (checkboxes `- [ ]`). El proyecto aplica **TDD con un commit por tarea**:
  - **Cada tarea incluye su test y su código**: nunca separes "tarea de código" y "tarea de test". Una tarea es un incremento pequeño de comportamiento que se hace con el ciclo *rojo → verde → refactor*.
  - Al principio de la sección describe el ciclo que se sigue en todas las tareas: 1) **Rojo**: escribir el test y ejecutarlo (`npx vitest run <fichero>`) para verlo fallar por el motivo esperado; 2) **Verde**: código mínimo para que pase; 3) **Refactor** respetando el `CLAUDE.md` y `npm test` completo en verde; 4) **Commit** con test + código juntos antes de pasar a la siguiente tarea.
  - Cada tarea lleva tres sub-puntos:
    - `Test:` fichero en `tests/<capa>/` (indica "nuevo" si no existe) y los casos concretos que se escriben primero. En bugs, el test reproduce el fallo.
    - `Código:` fichero(s) de la aplicación que se tocan y qué se implementa.
    - `Commit:` mensaje propuesto en Conventional Commits, en español y en el estilo del repo (p. ej. `feat(auth): añade el repositorio de usuarios`).
  - Tamaño: una sola cosa verificable de **5-15 minutos** contando test y código. Si es más, divídela; si es menos de 5, agrúpala con otra.
  - Numeradas `T01`, `T02`... con estimación.
  - Las tareas sin comportamiento testable con tests automáticos (añadir dependencias, cableado en `index.js`, documentación) también llevan su commit; en `Test:` pon "no aplica" y la verificación manual que se hace. Anótalo como decisión del agente.
  - Orden coherente con las dependencias, normalmente de dentro hacia fuera (db → models → repositories → services → middlewares → controllers → routes). Si un cambio rompe tests existentes, adáptalos en la misma tarea que provoca la rotura (cada commit debe dejar `npm test` en verde).
  - Cierra con una tarea de documentación (`CLAUDE.md`/`docs/`) si procede, y una última de verificación: `npm test` completo en verde y un commit por tarea en `git log`.
  - Las tareas de código deben respetar las convenciones del `CLAUDE.md` (capas, estilo, naming); menciónalas cuando sea relevante.
- **Criterios de aceptación** (checkboxes `- [ ]`): `CA01`, `CA02`... observables y comprobables (códigos HTTP, forma del JSON, comportamiento ante entradas inválidas, tests en verde). Incluye siempre uno que compruebe que la rama tiene un commit por tarea y que cada commit de código lleva su test. Redáctalos para que alguien pueda marcarlos tras probarlos, sin tener que interpretar nada.
- **Dudas y decisiones**:
  - *Dudas para el usuario*: lo que no puedes decidir tú y cambia el plan. Cada duda (`D01`...) lleva una **propuesta por defecto** (la que asume el plan) y el hueco `Respuesta: _pendiente_`. No bloquees la generación del plan por ellas.
  - *Decisiones tomadas por el agente*: todo lo que has resuelto por tu cuenta (`DEC01`...) con motivo y alternativa descartada, para que el usuario lo revise. Incluye aquí cualquier valor por defecto que hayas inventado (p. ej. issue `0`).
  - Si no hay nada en una de las dos, escribe "Ninguna".

## Reglas

- Idioma: español.
- El plan final no debe contener comentarios HTML de la plantilla ni `{{placeholders}}` sin sustituir.
- Las tareas y los criterios de aceptación son siempre checkboxes **sin marcar**.
- No inventes ficheros ni funciones existentes: si citas código, que exista (verifícalo); si es nuevo, indícalo como "nuevo".
- No implementes nada, no crees la rama, no hagas commit del plan salvo que el usuario lo pida.
