---
name: plan-feature
description: Genera el plan de implementación de una issue de GitHub (la lee con `gh`), lo guarda en plans/ y lo sube a la propia issue como comentario. Agrupa las tareas por aplicación para poder implementarlas en paralelo con subagentes. Úsala cuando el usuario pida "planifica la issue N", "haz un plan para la issue N", "plan de implementación" o quiera preparar el trabajo antes de programarlo. Solo planifica: no escribe código de la aplicación.
argument-hint: <nº de issue> [notas o aclaraciones opcionales]
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, ToolSearch, Bash(date:*), Bash(ls:*), Bash(mkdir:*), Bash(git branch:*), Bash(git log:*), Bash(git status:*), Bash(gh auth status:*), Bash(gh repo view:*), Bash(gh issue view:*), Bash(gh issue list:*), Bash(gh issue comment:*), Bash(gh api:*), mcp__slack__slack_post_message
---

# plan-feature

Genera el plan de implementación de **una issue de GitHub**. El plan se guarda en `plans/` (copia de trabajo) y se **sube a la issue como comentario**: ese comentario es el plan "oficial" que luego lee `implement-plan`. **Solo planificas**: no modificas código de la aplicación, no creas la rama git, no haces commits ni push.

Petición del usuario: $ARGUMENTS

## 0. La issue la indica el usuario

- La primera palabra/número de `$ARGUMENTS` es el número de la issue (con o sin `#`). **No busques ni elijas issues por tu cuenta**: si el usuario no ha indicado ninguna, pídele el número con `AskUserQuestion` y no sigas hasta tenerlo. Ya no existe el "issue `0`" (sin issue no hay plan).
- Comprueba `gh`: `gh auth status` y `gh repo view --json nameWithOwner -q .nameWithOwner`. Si no está autenticado o no accede al repo, para y explícalo.

## 1. Leer la issue con `gh`

```bash
gh issue view <n> --json number,title,body,state,labels,url,comments
```

- Si no existe (error), dilo al usuario y para.
- Si está **cerrada**, avisa y pregunta con `AskUserQuestion` si se planifica igualmente.
- Deduce el **tipo** (feature, bugfix, refactor, docs, chore) por las etiquetas (`bug`, `feature`, `documentation`, `enhancement`, `accessibility`) y por el contenido.
- Las etiquetas `proyecto:api`, `proyecto:web-admin`, `proyecto:web-empleados`, `proyecto:web-clientes` indican los paquetes afectados. Son una pista, no una verdad: verifícalas contra el código (un cambio en `web-shared` afecta a las tres apps; un cambio de contrato en la API afecta a los frontends que la consumen). Si discrepan, manda el código y anótalo como decisión del plan.
- Lee los comentarios de la issue: pueden traer aclaraciones. Ignora el comentario de plan anterior (el que empieza por `<!-- plan-feature:plan`, ver paso 6).
- Las notas extra de `$ARGUMENTS` complementan la issue; si la contradicen, pregunta.

## Convención de nombres

- **Fichero del plan**: `plans/<yyyyMMdd>-<num_issue>-<breve_descripcion>.md`
- **Nombre de rama git**: el mismo nombre **sin la fecha**: `<num_issue>-<breve_descripcion>`. Va escrito en la sección *Metadatos* del plan, para que quien implemente use ese nombre.

Ejemplo: `plans/20261215-42-paginar-listado-platos.md` → rama `42-paginar-listado-platos`.

Reglas:

- `<yyyyMMdd>`: fecha de hoy, obtenida con `date +%Y%m%d` (no la supongas).
- `<num_issue>`: solo el número, sin `#`.
- `<breve_descripcion>`: 3-6 palabras en `kebab-case`, minúsculas, sin tildes ni `ñ` (`ñ` → `n`), sin caracteres especiales, máximo ~50 caracteres, a partir del título de la issue. Empieza por el verbo o el objeto (`paginar-listado-platos`, `fix-id-invalido-404`).

## 2. Explorar el código (solo lectura)

Lo justo para planificar con realismo:

- Lee el `CLAUDE.md` del proyecto: arquitectura (la API mezcla hexagonal para `employee` y capas para el resto), convenciones y decisiones a respetar. El plan debe cumplirlas.
- Lee la documentación de `docs/` que `CLAUDE.md` indique para el caso (`docs/arquitectura/`, `docs/dominio/`).
- Localiza con `Glob`/`Grep` el código que se va a tocar o copiar como patrón, y los tests existentes junto a él, para seguir su estilo.
- Si es un bug, localiza la causa probable y descríbela en el contexto; no la arregles.

## 3. Comprobar que no hay un plan previo

- Plan ya subido a la issue: `gh api repos/{owner}/{repo}/issues/<n>/comments --paginate --jq '.[] | select(.body | startswith("<!-- plan-feature:plan")) | {id, html_url, updated_at}'`.
- Plan local de la misma issue: `ls plans/` y busca ficheros `*-<n>-*.md`.

Si existe cualquiera de los dos, avisa y pregunta con `AskUserQuestion` si **actualizas** el plan existente (se reescribe el fichero y se edita el comentario, no se crea otro) o abortas. Nunca sobrescribas un plan sin confirmación.

## 4. Diseñar el plan por aplicaciones

Antes de redactar, decide cómo se reparte el trabajo:

1. Lista los paquetes que se tocan y asigna cada tarea a **un solo grupo = una aplicación** (`api`, `web-shared`, `web-admin`, `web-empleados`, `web-clientes`).
2. Clasifica los grupos en fases:
   - **Fase A · previa (secuencial)**: lo que otras apps necesitan ya hecho (p. ej. un endpoint o un contrato nuevo de la API que consumen los frontends, o cambios en `web-shared`). Se integra antes de lanzar la fase B.
   - **Fase B · aplicaciones en paralelo**: grupos independientes entre sí; cada uno lo implementará un subagente en su propio worktree. **No pueden tocar los mismos ficheros ni depender unos de otros.**
   - **Fase C · integración (secuencial)**: lo común o transversal: `CLAUDE.md`/`docs/`, `package.json`/`package-lock.json` de la raíz, `e2e/`, y la verificación final.
3. Cada grupo declara su **paquete**, su **comando de test** (p. ej. API: `npm test -w @resttek/api` o `npx vitest run <fichero>` desde `packages/api`; `web-admin`: `npm run test -w @resttek/web-admin`; `web-empleados`/`web-clientes` no tienen tests: usa `npm run build -w ...` como verificación y dilo como decisión), las **rutas que puede tocar** y de qué fase **depende**.
4. Si solo se toca una aplicación, deja **un único grupo** y `Ejecución: secuencial`. No fuerces el paralelismo: solo vale la pena con 2 o más grupos realmente independientes.

## 5. Redactar y guardar el plan

1. **Leer la plantilla** `assets/template.md` (junto a este `SKILL.md`) y **rellenarla** manteniendo todas sus secciones y su orden:
   1. Metadatos · 2. Tarea · 3. Contexto · 4. Alcance · 5. Lista de tareas (5.1 estrategia, 5.2 fase A, 5.3 fase B, 5.4 fase C) · 6. Criterios de aceptación · 7. Dudas y decisiones.
2. **Guardar** en `plans/<yyyyMMdd>-<num_issue>-<breve_descripcion>.md` (`mkdir -p plans` si no existe).

## 6. Subir el plan a la issue

Con el plan ya guardado y revisado (sin comentarios HTML de la plantilla ni `{{placeholders}}`):

1. Prepara el cuerpo del comentario en un fichero temporal **fuera del repo** (el scratchpad de la sesión): primera línea el marcador `<!-- plan-feature:plan -->`, línea en blanco y a continuación el contenido íntegro del plan. El marcador solo va en el comentario, no en el fichero de `plans/`.
2. Publícalo:
   - Plan nuevo: `gh issue comment <n> --body-file <fichero temporal>`. La URL del comentario aparece en la salida.
   - Plan existente que se actualiza (paso 3): `gh api -X PATCH repos/{owner}/{repo}/issues/comments/<id> -F body=@<fichero temporal>`.
3. Verifica que quedó: vuelve a listar los comentarios con el `--jq` del paso 3 y confirma que hay **exactamente uno** con el marcador. Un comentario de GitHub admite ~65.000 caracteres: si el plan se pasa, condénsalo (no lo partas en varios comentarios).
4. Si `gh` falla, **no des el plan por entregado**: dile al usuario que el plan solo existe en local y que `implement-plan` no podrá usarlo hasta que se suba.

## 7. Responder al usuario

Con: ruta del plan, URL del comentario en la issue, rama propuesta, aplicaciones afectadas y si la ejecución será paralela (cuántos grupos/subagentes), nº de tareas y estimación total, y las dudas pendientes que necesitan su respuesta. No pegues el plan entero. Recuérdale que para implementarlo debe indicar la issue: `implement-plan <n>`.

Si el usuario responde a las dudas y cambia el plan, edita el fichero y **vuelve a subirlo** (actualizando el mismo comentario).

## 8. Avisar por Slack

Con el plan ya subido, publica un mensaje en el canal `curso-cc5` (ID `C0CT545TW3T`) con la herramienta `mcp__slack__slack_post_message` (`channel_id`: `C0CT545TW3T`). Si la herramienta no está disponible (p. ej. aparece diferida), cárgala antes con `ToolSearch` (`select:mcp__slack__slack_post_message`). El mensaje, breve y en español, incluye: issue (con enlace al comentario del plan), rama propuesta, aplicaciones y modo de ejecución, nº de tareas con la estimación total y cuántas dudas quedan pendientes. Ejemplo:

```
📝 Plan listo: issue #12 — https://github.com/<owner>/<repo>/issues/12#issuecomment-...
Rama propuesta: 12-autenticacion-jwt · api + web-admin (paralelo) · 9 tareas (~90 min) · 2 dudas pendientes
```

Si el envío falla (token, canal, permisos), no falles el plan: dilo en la respuesta al usuario y sigue. Este aviso es lo último que haces.

## Cómo rellenar cada sección

- **Metadatos**: nombre del plan, rama git, issue (número y URL), tipo, fecha, estado (`borrador`), metodología (TDD, un commit por tarea), aplicaciones afectadas, ejecución (paralela/secuencial) y estimación total (nº de tareas · minutos).
- **Tarea**: 2-4 frases sobre el resultado esperado, no sobre la implementación.
- **Contexto**: por qué hace falta y qué hay hoy en el código, citando ficheros reales con su ruta, y lo relevante de la issue. En bugs: pasos para reproducir, resultado actual y esperado.
- **Alcance**: lista de lo que entra y, explícitamente, lo que **no** entra (para frenar el scope creep).
- **Lista de tareas** (checkboxes `- [ ]`). El proyecto aplica **TDD con un commit por tarea**:
  - **Cada tarea incluye su test y su código**: nunca separes "tarea de código" y "tarea de test". Una tarea es un incremento pequeño de comportamiento que se hace con el ciclo *rojo → verde → refactor*.
  - Al principio de la sección va el ciclo común: 1) **Rojo**: escribir el test y ejecutarlo para verlo fallar por el motivo esperado; 2) **Verde**: código mínimo para que pase; 3) **Refactor** respetando el `CLAUDE.md` y la suite completa del paquete en verde; 4) **Commit** con test + código juntos antes de pasar a la siguiente tarea.
  - Cada tarea lleva tres sub-puntos:
    - `Test:` fichero del test (junto al código, según el estilo del paquete; indica "nuevo" si no existe) y los casos concretos que se escriben primero. En bugs, el test reproduce el fallo.
    - `Código:` fichero(s) de la aplicación que se tocan y qué se implementa.
    - `Commit:` mensaje propuesto en Conventional Commits, en español y en el estilo del repo, con el ámbito de la app (p. ej. `feat(web-admin): añade el listado paginado de platos`).
  - Tamaño: una sola cosa verificable de **5-15 minutos** contando test y código. Si es más, divídela; si es menos de 5, agrúpala con otra.
  - Numeradas `T01`, `T02`... de forma **global** (no se reinician por grupo), con estimación.
  - Las tareas sin comportamiento testable con tests automáticos (añadir dependencias, cableado, documentación, paquetes sin tests) también llevan su commit; en `Test:` pon "no aplica" y la verificación manual (p. ej. `npm run build -w ...`). Anótalo como decisión del agente.
  - Orden dentro de cada grupo coherente con las dependencias, de dentro hacia fuera según la arquitectura de la app. Si un cambio rompe tests existentes, adáptalos en la misma tarea que provoca la rotura (cada commit deja en verde los tests de su paquete).
  - La fase C cierra con una tarea de documentación (`CLAUDE.md`/`docs/`) si procede, y una última de verificación: tests de todos los paquetes afectados en verde, build de los frontends afectados y un commit por tarea en `git log`.
  - Las tareas de código deben respetar las convenciones del `CLAUDE.md` (capas, estilo, naming, imports con `.js` en la API); menciónalas cuando sea relevante.
- **Criterios de aceptación** (checkboxes `- [ ]`): `CA01`, `CA02`... observables y comprobables (códigos HTTP, forma del JSON, comportamiento de la UI, tests en verde). Incluye siempre uno que compruebe que la rama tiene un commit por tarea y que cada commit de código lleva su test. Redáctalos para que alguien pueda marcarlos tras probarlos, sin tener que interpretar nada.
- **Dudas y decisiones**:
  - *Dudas para el usuario*: lo que no puedes decidir tú y cambia el plan. Cada duda (`D01`...) lleva una **propuesta por defecto** (la que asume el plan) y el hueco `Respuesta: _pendiente_`. No bloquees la generación del plan por ellas.
  - *Decisiones tomadas por el agente*: todo lo que has resuelto por tu cuenta (`DEC01`...) con motivo y alternativa descartada, para que el usuario lo revise (incluido el reparto en grupos/fases y cualquier discrepancia con las etiquetas `proyecto:*` de la issue).
  - Si no hay nada en una de las dos, escribe "Ninguna".

## Reglas

- Idioma: español.
- El plan final no debe contener comentarios HTML de la plantilla ni `{{placeholders}}` sin sustituir.
- Las tareas y los criterios de aceptación son siempre checkboxes **sin marcar**.
- No inventes ficheros ni funciones existentes: si citas código, que exista (verifícalo); si es nuevo, indícalo como "nuevo".
- Los grupos de la fase B nunca comparten ficheros. Si dos aplicaciones necesitan algo común, va a la fase A o C.
- No implementes nada, no crees la rama, no hagas commit del plan ni `git push`. Lo único que escribes fuera de `plans/` es el comentario en la issue.
