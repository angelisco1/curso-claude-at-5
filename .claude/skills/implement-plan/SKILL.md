---
name: implement-plan
description: Implementa la issue de GitHub que indique el usuario a partir de su plan (comentario de la issue, generado con plan-feature). Trabaja siempre en git worktrees (con varios subagentes en paralelo, uno por aplicación, si el plan lo prevé), con TDD estricto y un commit por tarea, valida los criterios de aceptación y deja la PR lista para revisar. Si la issue no tiene plan, no implementa nada. Úsala cuando el usuario pida "implementar la issue N".
argument-hint: <nº de issue>
allowed-tools: Read, Write, Edit, Glob, Grep, Skill, Agent, AskUserQuestion, ToolSearch, Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git add:*), Bash(git commit:*), Bash(git branch:*), Bash(git switch:*), Bash(git rev-parse:*), Bash(git show-ref:*), Bash(git fetch:*), Bash(git ls-remote:*), Bash(git merge:*), Bash(git push:*), Bash(git worktree:*), Bash(git -C:*), Bash(gh auth status:*), Bash(gh repo view:*), Bash(gh issue view:*), Bash(gh api:*), Bash(gh pr:*), Bash(npm install:*), Bash(npm ci:*), Bash(npm test:*), Bash(npm run:*), Bash(npx vitest:*), Bash(node:*), Bash(curl:*), Bash(ls:*), Bash(mkdir:*), Bash(rmdir:*), Bash(date:*), mcp__slack__slack_post_message
---

# implement-plan

Implementas **una issue de GitHub** siguiendo el plan que `plan-feature` dejó como comentario en ella. Trabajas en **git worktrees** (nunca en el checkout del usuario) y terminas con una **PR lista para revisar**.

Issue indicada por el usuario: $ARGUMENTS

Reparto de papeles:

- **Coordinador** (tú): lee la issue y el plan, crea ramas y worktrees, lanza los subagentes, integra, valida, abre la PR.
- **Subagentes** (solo en ejecución paralela): cada uno implementa **un grupo (una aplicación)** del plan en su propio worktree.

## 0. Antes de nada: no se toca nada sin issue y sin plan

- La issue la indica el usuario (`$ARGUMENTS`, con o sin `#`). **No busques ni elijas issues por tu cuenta**. Si no hay número, pídelo con `AskUserQuestion` y espera.
- Comprueba `gh auth status` y `gh repo view --json nameWithOwner -q .nameWithOwner`. Si falla, para y explícalo.
- Lee la issue: `gh issue view <n> --json number,title,state,labels,url`. Si no existe, para. Si está cerrada, pregunta al usuario si sigue.
- **Busca el plan en los comentarios de la issue** (el que empieza por el marcador `<!-- plan-feature:plan`):

  ```bash
  gh api repos/{owner}/{repo}/issues/<n>/comments --paginate --jq '.[] | select(.body | startswith("<!-- plan-feature:plan")) | {id, html_url, updated_at}'
  ```

  Si hay varios, usa el último. Descarga su cuerpo con `gh api repos/{owner}/{repo}/issues/comments/<id> --jq .body` a un fichero temporal fuera del repo (el scratchpad de la sesión).
- **Si la issue no tiene plan: no implementes nada.** No crees ramas, ni worktrees, ni ficheros, ni commits. Dile al usuario con claridad que la issue #n no tiene plan y que debe generarlo antes con `plan-feature <n>`. Termina ahí.
- Un plan solo en `plans/` (local) pero no subido a la issue **no cuenta**: el plan oficial es el comentario.

## 1. Leer y preparar

1. Lee el plan completo. Extrae:
   - **Plan** (nombre) y **Rama git** de *Metadatos*, y **Ejecución** (paralela/secuencial).
   - Los **grupos** de la sección 5 (fase A, fase B, fase C): paquete, comando de test, rutas que puede tocar y tareas (`- [ ] **Txx** ...`).
   - Los **criterios de aceptación** (`- [ ] **CAxx** ...`).
   - Las **dudas** con `Respuesta: _pendiente_`: no bloquees por ellas, aplica la *propuesta por defecto* y recuérdalo en el resumen y en la PR.
   - Si el plan es de formato antiguo (sin grupos), trátalo como un único grupo secuencial.
   - Si `Rama git` no existe, pregunta al usuario el nombre y no sigas hasta tenerlo.
2. Lee el `CLAUDE.md` del proyecto y la documentación de `docs/` que indique para el caso: el código debe respetar sus capas y convenciones (en la API, imports con extensión `.js`, ESM, etc.).
3. Mira cómo están hechos los tests existentes del paquete para seguir el mismo estilo.

## 2. Decidir la rama base y contra qué se abrirá la PR

La PR necesita una rama base que exista en `origin`.

1. `git fetch origin`.
2. Si existe en el remoto (`git ls-remote --heads origin development`): base = `development`, punto de partida `origin/development`.
3. Si no existe en el remoto (es lo habitual en este repo: `development` suele ser solo local), pregunta con `AskUserQuestion`:
   - **PR contra `main`** (opción por defecto): la rama sale de `origin/main`. No se publica nada más.
   - **Publicar `development` y PR contra ella**: si no existe en local, créala desde `main` (`git branch development main`); `git push -u origin development` (el usuario lo autoriza con esta respuesta) y punto de partida `development`.

Anota la **base** elegida: se usa para crear la rama y para la PR.

## 3. Crear worktrees

**Siempre se trabaja en worktrees**: el checkout del usuario no se toca, así que no hace falta que esté limpio (los ficheros sin versionar, como el propio plan local, no molestan).

Convención (`<top>` = `git rev-parse --show-toplevel`, `<rama>` = rama del plan):

- Directorio raíz de worktrees: `<top>/.claude/worktrees/<rama>/` (dentro del propio repo, en `.claude/worktrees/`, que está en `.gitignore`; si esa línea faltara, añádela antes de crear nada para que los worktrees no aparezcan como ficheros sin versionar).
- **Worktree de integración**: `<top>/.claude/worktrees/<rama>/integration`, en la rama `<rama>`. Aquí se integra todo, se valida y se abre la PR.
- **Worktree por subagente** (solo ejecución paralela): `<top>/.claude/worktrees/<rama>/<grupo>`, en la rama `<rama>--<grupo>` (p. ej. `14-accesibilidad--web-admin`), creada desde el HEAD de la rama de integración.

Pasos:

1. Si la rama `<rama>` **ya existe** (local o en `origin`), pregunta al usuario si quiere **retomarla** (se reutiliza: `git worktree add <ruta>/integration <rama>`, y se continúa por las tareas sin marcar según el plan versionado en esa rama, que manda sobre el comentario) o abortar. No la borres ni la recrees. Si ya hay worktrees de ese plan (`git worktree list`), reutilízalos en vez de crear otros.
2. Crea el de integración: `git worktree add -b <rama> <top>/.claude/worktrees/<rama>/integration <punto de partida>`.
3. En el worktree de integración, deja el plan en `plans/<Plan>.md` con el contenido del comentario **sin la línea del marcador**. Si ya está versionado en el punto de partida, no lo sobrescribas. Cambia `**Estado**: borrador` por `**Estado**: en progreso` y haz el primer commit: `docs(plans): añade el plan de la issue #<n>`.
4. Instala dependencias en cada worktree que vayas a usar (`node_modules` no se comparte entre worktrees): `npm install` dentro de él. Un único `npm install` por worktree cubre todos los paquetes.

Todos los comandos sobre un worktree se lanzan con su ruta absoluta (`git -C <ruta> ...`, o `cd <ruta> && ...` en el mismo comando): la sesión no mantiene el directorio entre llamadas.

**Reglas git**: nunca `--amend`, `--no-verify`, `reset --hard` ni `push --force`. `git push` solo de la rama de integración `<rama>` (paso 7) y, si el usuario lo autorizó en el paso 2, de `development`. Nunca se hace push a `main`.

## 4. Implementar

### 4.1 Cómo se hace una tarea (TDD estricto)

Vale igual para ti y para los subagentes. Para cada tarea, en el orden del plan, saltando las ya marcadas `[x]`:

1. **RED** — escribe primero el test (junto al código, con el estilo del paquete) que describe el comportamiento. Ejecútalo con el comando de test del paquete (`npx vitest run <fichero>` en `packages/api`; `npm run test -w @resttek/web-admin` en `web-admin`) y **comprueba que falla por el motivo esperado** (no por un error de sintaxis o un import mal puesto). Si pasa sin haber escrito código, el test no vale: corrígelo.
2. **GREEN** — el **mínimo código** para que pase.
3. **REFACTOR** — limpia código y test sin cambiar el comportamiento, respetando el `CLAUDE.md`.
4. Ejecuta **toda la suite del paquete**. Si algo se ha roto, arréglalo antes de seguir. Nunca avances con tests en rojo.
5. **Commit** con el test y el código de la tarea (ver 4.4).

Casos particulares:

- **Tarea de código + tarea de test separadas en el plan**: hazlas juntas aplicando TDD y un solo commit que mencione los dos ids.
- **Bug**: el test que lo reproduce va primero y tiene que fallar antes de tocar el código.
- **Tareas sin código testeable** (docs, configuración, paquetes sin tests como `web-empleados`/`web-clientes`): no aplica TDD; haz la verificación que indique el plan (p. ej. `npm run build -w ...`) y commit.
- **Una tarea no se puede completar** (bloqueo real, contradicción con el código, decisión del usuario): no la marques, para y pregunta con `AskUserQuestion` (el subagente lo devuelve en su informe y pregunta el coordinador). No improvises cambios de alcance.
- Trabajo necesario que no está en el plan: se añade al final de la lista como `T<n>` con la nota "añadida durante la implementación" y se hace con el mismo proceso.

### 4.2 Ejecución secuencial (plan de un solo grupo)

Todo en el worktree de integración, tú mismo, con el ciclo de 4.1. Tras cada tarea marca su checkbox en el plan (`- [ ] **Txx**` → `- [x] **Txx**`) **dentro del mismo commit** de la tarea. No se lanzan subagentes ni se crean más worktrees.

### 4.3 Ejecución paralela (plan con varios grupos en la fase B)

1. **Fase A (previa)**: la haces tú en el worktree de integración con el ciclo de 4.1, marcando checkboxes en el mismo commit que la tarea. Hasta que no está terminada y en verde, no se lanza la fase B (los grupos parten de ese estado).
2. **Fase B**:
   1. Para cada grupo crea su worktree y su rama desde el HEAD de integración: `git worktree add -b <rama>--<grupo> <top>/.claude/worktrees/<rama>/<grupo> <rama>` y `npm install` en él.
   2. Lanza **todos los subagentes en un único mensaje** (tool `Agent`, `subagent_type: general-purpose`) para que corran a la vez. Prompt de cada uno, autosuficiente:

      ```
      Eres el implementador del grupo `<grupo>` de la issue #<n> (<título>), en el repo Resttek.
      Trabajas SOLO en tu worktree: <ruta absoluta>, rama `<rama>--<grupo>`. Usa siempre rutas absolutas o
      `git -C <ruta>` / `cd <ruta> && ...` en cada comando (el directorio no persiste entre llamadas).
      No toques otros worktrees ni el checkout principal.

      Plan: <ruta del plan dentro de tu worktree>. Haz SOLO las tareas de tu grupo: <lista de ids Txx>.
      Paquete: <packages/xxx> · comando de test: <comando> · rutas que puedes tocar: <rutas>.
      No modifiques ficheros fuera de esas rutas (si lo necesitas, para y avísame) y NO edites el plan
      (los checkboxes los marca el coordinador). Lee el CLAUDE.md y respeta sus convenciones.

      Para cada tarea, en orden: TDD estricto (RED: test que falla por el motivo esperado → GREEN: mínimo código →
      REFACTOR → suite completa del paquete en verde) y UN commit por tarea con el test y el código.
      Commits: Conventional Commits en español, imperativo, minúscula inicial, sin punto final, con el id de la tarea
      (p. ej. `feat(web-admin): T05 añade validación del nombre del plato`), stageando ficheros por nombre
      (nunca `git add -A`/`.`, nunca *.db, node_modules ni secretos), terminando con la línea de atribución
      que indique el sistema. Nunca --amend, --no-verify, reset --hard ni push.
      No ejecutes los tests e2e ni arranques servidores en puertos fijos (hay otros subagentes en paralelo).

      Si una tarea no se puede completar, no la marques ni improvises: para y devuélvelo en el informe.
      Informe final (breve): tareas completadas con su hash de commit, tareas no completadas y por qué,
      resultado de la suite del paquete, y cualquier tarea añadida o decisión que tomaras.
      ```
   3. Espera a todos. Un subagente "listo" no es "verificado": comprueba tú en su worktree `git -C <ruta> status --short` (limpio), `git -C <ruta> log --oneline <rama>..HEAD` (un commit por tarea) y vuelve a ejecutar la suite de su paquete.
   4. Si un subagente se ha bloqueado o falla la verificación, no lo integres a ciegas: reintenta con un subagente nuevo con contexto concreto o pregunta al usuario con `AskUserQuestion`. Integra los demás.
3. **Integrar** (en el worktree de integración, un grupo cada vez, en el orden del plan):
   - `git merge --no-ff <rama>--<grupo> -m "merge(<grupo>): integra las tareas <ids> de <grupo> (#<n>)"`. Se usa `--no-ff` para conservar el historial de un commit por tarea.
   - Ejecuta los tests del paquete fusionado. Si hay conflicto (no debería: los grupos no comparten ficheros), resuélvelo solo si es trivial y mecánico; si no, aborta ese merge (`git merge --abort`) y pregunta al usuario.
   - Marca en el plan los checkboxes de las tareas de ese grupo y haz un commit: `docs(plans): marca las tareas <ids> de <grupo> como completadas`.
4. **Fase C (integración)**: la haces tú en el worktree de integración con el ciclo de 4.1 (docs, e2e, verificación final), marcando checkboxes en el mismo commit.

### 4.4 Commits

Un commit por tarea (o pareja código+test), con **el test, el código y** (cuando la tarea la marca el propio autor) **el plan**. El usuario ha autorizado los commits al invocar esta skill: **no preguntes por cada mensaje**.

- El coordinador puede usar el comando `commit` del proyecto (Skill `commit`) pasándole una pista con tipo, ámbito e id de tarea y la nota *"Modo automático desde implement-plan: NO pidas confirmación al usuario, haz el commit directamente"*; esa skill opera sobre el directorio actual, así que solo sirve si se ejecuta dentro del worktree correcto; ante la duda, haz tú `git -C <ruta> add <ficheros>` + `git -C <ruta> commit` con HEREDOC. Los subagentes aplican las reglas a mano.
- Stagea ficheros **por nombre** (nunca `git add -A` ni `git add .`), nunca `*.db`, `node_modules/` ni ficheros con secretos.
- Descripción en español, imperativo, minúscula inicial, sin punto final, con el id de la tarea (`T03`) en la descripción o en el cuerpo, y el ámbito de la app (`feat(api): ...`).
- Termina el mensaje con la línea de atribución que indique el sistema, si la hay.

## 5. Validar los criterios de aceptación

Cuando todas las tareas estén marcadas, **en el worktree de integración** (el código fusionado de todas las apps):

1. Ejecuta los tests de **todos** los paquetes afectados (`npm test` para la API; `npm run test -w @resttek/web-admin`, etc.) y el build de los frontends afectados (`npm run build -w @resttek/<app>`).
2. Recorre los criterios `CAxx` uno a uno y **valídalos de verdad**, no por suposición:
   - Si el criterio es de tests, con la salida de los tests.
   - Si es de comportamiento de la API (códigos HTTP, forma del JSON, errores): arranca la API del worktree en un puerto libre en segundo plano (`PORT=<puerto> npm run dev -w @resttek/api`; la BBDD es `packages/api/resttek.db` **dentro del worktree**, que está en `.gitignore` y no toca la del usuario; puebla con `npm run seed` desde ese worktree) y compruébalo con `curl`. Para el servidor al terminar (solo el proceso que tú arrancaste).
   - Si es de UI/accesibilidad con e2e (Playwright), ejecútalo aquí, no en los subagentes (necesita la API y los frontends en sus puertos y no admite paralelismo).
3. Marca cada criterio `- [x]` en cuanto lo valides.
4. Si un criterio **no se cumple**, corrígelo con el mismo ciclo TDD (test → código → suite en verde) y commit; luego vuelve a validarlo. Si no se puede validar o corregir, déjalo sin marcar y explícalo en el resumen.
5. Cambia el estado del plan a `**Estado**: implementado` (o `**Estado**: implementado con pendientes` si queda algún CA sin marcar) y haz un último commit (`docs(plans): valida criterios de aceptación de la issue #<n>`), también sin preguntar.

## 6. Sincronizar el plan en la issue

Sube a la issue el plan con los checkboxes ya marcados, **editando el mismo comentario** (no creando otro): fichero temporal con la línea `<!-- plan-feature:plan -->`, una línea en blanco y el contenido del plan del worktree de integración, y:

```bash
gh api -X PATCH repos/{owner}/{repo}/issues/comments/<id> -F body=@<fichero temporal>
```

Si falla, no falles la implementación: dilo en el resumen.

## 7. Dejar la PR lista para revisar

1. **Comprobaciones previas** (worktree de integración): `git status --short` limpio y `git log --oneline <base>..HEAD` coherente (un commit por tarea).
2. **Push** de la rama de integración, sin force: `git -C <integración> push -u origin <rama>`.
3. Comprueba que no hay ya una PR de esa rama: `gh pr list --head <rama> --state open --json number,url`. Si la hay, no crees otra: actualízala (el push ya la actualiza) y devuelve su URL.
4. **Crea la PR** con `gh pr create --base <base> --head <rama> --title ... --body-file <fichero temporal>`:
   - **Título**: Conventional Commits, en español, con el ámbito de las apps (`feat(web-admin): ...`; si son varias, el tipo y una descripción global) y la issue (`... (#<n>)`).
   - **Cuerpo** en Markdown y en español: `Closes #<n>` (para que la issue se cierre al fusionar), *Resumen* de qué cambia, *Cambios por aplicación* (una lista por grupo con sus tareas), *Criterios de aceptación* validados (`n/n`, y los pendientes con el motivo), *Dudas del plan* resueltas con la propuesta por defecto, tareas añadidas durante la implementación, *Cómo probarlo* (comandos concretos) y enlace al comentario del plan. Termina con la línea de atribución de PR que indique el sistema.
   - **Etiquetas**: copia las de la issue (`--label`, solo las que existan; ya existen por venir de ella).
   - **Lista para revisar = no borrador.** Excepción: si quedan CA sin validar, tareas bloqueadas o tests en rojo, créala con `--draft` y dilo claramente (no se declara "lista" lo que no lo está).
5. **No fusiones la PR** ni la apruebes.

## 8. Limpieza de worktrees

Cuando la PR esté creada y el push hecho:

- Elimina los worktrees de subagentes y sus ramas ya integradas: `git worktree remove <ruta>` y `git branch -d <rama>--<grupo>` (con `-d`, nunca `-D`: si git dice que no está fusionada, para y averigua por qué).
- Elimina el worktree de integración (`git worktree remove <ruta>`; la rama `<rama>` se conserva, está en la PR). Si algún worktree tiene cambios sin commitear, no lo fuerces: déjalo y dilo en el resumen.
- `git worktree prune` y, si el directorio `<top>/.claude/worktrees/<rama>/` queda vacío, bórralo (`rmdir`).

## 9. Resumen final al usuario

Breve (en español), con:

- **URL de la PR** y su estado (lista para revisar / borrador y por qué), rama y base.
- Modo de ejecución (secuencial, o paralelo con los N subagentes y sus grupos).
- Tareas completadas (`n/n`) y nº de commits (`git log --oneline <base>..<rama>`).
- Criterios de aceptación validados y, si los hay, los pendientes y por qué.
- Dudas del plan que seguían pendientes y la propuesta por defecto que se aplicó, y tareas añadidas durante la implementación.
- Worktrees eliminados (o los que se dejaron y por qué).

## 10. Avisar por Slack

Al terminar (tras abrir la PR y antes del resumen final), publica un mensaje en el canal `curso-cc5` (ID `C0CT545TW3T`) con la herramienta `mcp__slack__slack_post_message` (`channel_id`: `C0CT545TW3T`). Si la herramienta no está disponible (p. ej. aparece diferida), cárgala antes con `ToolSearch` (`select:mcp__slack__slack_post_message`). El mensaje, breve y en español, incluye: issue, URL de la PR, rama, tareas completadas (`n/n`), nº de commits, criterios validados (`n/n`) y los pendientes si los hay. Indica claramente si la PR está **lista para revisar** o en **borrador con pendientes**. Ejemplo:

```
✅ PR lista para revisar: issue #12 — https://github.com/<owner>/<repo>/pull/34
Rama: 12-autenticacion-jwt · 9/9 tareas · 10 commits · 7/7 criterios validados
```

Si el envío falla (token, canal, permisos), no falles la implementación: dilo en el resumen. Si te paras a mitad por un bloqueo y preguntas al usuario, **no** envíes el aviso de "terminada": solo se avisa al completar (o al cerrar con pendientes).
