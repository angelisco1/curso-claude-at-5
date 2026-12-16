---
name: implement-plan
description: Implementa un plan de plans/ (generado con plan-feature) tarea a tarea con TDD estricto, en una rama nueva sacada de development, marcando cada checkbox del plan y haciendo un commit por tarea; al final valida los criterios de aceptación. Úsala cuando el usuario pida "implementar" el plan que se le pasa.
argument-hint: <ruta del plan, p. ej. plans/20261215-12-autenticacion-jwt.md>
allowed-tools: Read, Write, Edit, Glob, Grep, Skill, AskUserQuestion, Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git add:*), Bash(git commit:*), Bash(git branch:*), Bash(git checkout:*), Bash(git switch:*), Bash(git rev-parse:*), Bash(git show-ref:*), Bash(npm test:*), Bash(npx vitest:*), Bash(npm start:*), Bash(node:*), Bash(curl:*), Bash(ls:*), Bash(mkdir:*), Bash(date:*), mcp__slack__slack_post_message
---

# implement-plan

Implementas un plan de implementación ya escrito (normalmente en `plans/`, generado con la skill `plan-feature`).

Plan indicado por el usuario: $ARGUMENTS

## 0. Antes de nada: no se toca nada sin plan

- Si `$ARGUMENTS` está vacío o no apunta a un fichero existente, **no hagas nada**: pide al usuario la ruta del plan (puedes listar `plans/` para ofrecerle opciones con `Question`) y espera su respuesta.
- No crees ramas, no edites ficheros y no hagas commits hasta tener el plan.

## 1. Leer y preparar

1. Lee el plan completo. Extrae:
   - **Rama git** de la sección *Metadatos* (`- **Rama git**: \`...\``). Si no existe, pregunta al usuario el nombre y no sigas hasta tenerlo.
   - La **lista de tareas** (`- [ ] **Txx** ...`) y los **criterios de aceptación** (`- [ ] **CAxx** ...`).
   - Las **dudas** con `Respuesta: _pendiente_`: no bloquees por ellas, aplica la *propuesta por defecto* y recuérdalo en el resumen final.
2. Lee el `CLAUDE.md` del proyecto y la documentación de `docs/` que indique para el caso: el código debe respetar sus capas, convenciones (snake_case, sin `;`, `const`, CommonJS...) y decisiones.
3. Mira cómo están hechos los tests existentes en `tests/<capa>/` para seguir el mismo estilo (vitest).

## 2. Crear la rama

1. `git status --short`: si hay cambios **modificados en ficheros versionados** que no pertenecen al plan, para y pregunta al usuario qué hacer (no hagas stash ni descartes nada por tu cuenta). Los ficheros sin versionar (p. ej. el propio plan, `vendehumos.db`, `node_modules/`) no impiden seguir.
2. Asegura que existe `development`:
   - `git show-ref --verify --quiet refs/heads/development` → si existe, úsala.
   - Si no existe, créala desde `main` o, si no hay `main`, desde `master`: `git branch development <main|master>`. Si no existe ninguna de las dos, para y pregunta.
3. Crea la rama del plan desde `development` y cámbiate a ella: `git switch -c <rama> development`.
   - Si la rama **ya existe**, pregunta al usuario si quiere retomarla (se continúa por la primera tarea sin marcar) o abortar. No la borres ni la recrees.
4. Cambia en el plan `**Estado**: borrador` por `**Estado**: en progreso` (entrará en el primer commit).

**Nunca hagas `git push`**, ni `--amend`, ni `--no-verify`, ni `reset --hard`.

## 3. Implementar las tareas, una a una, con TDD estricto

Recorre las tareas en el orden del plan, saltando las que ya estén marcadas `[x]`. Para cada tarea:

1. **RED** — escribe primero el test en `tests/<capa>/` que describe el comportamiento de la tarea. Ejecútalo (`npx vitest run <fichero>`) y **comprueba que falla, y que falla por el motivo esperado** (no por un error de sintaxis o un `require` mal puesto). Si pasa sin haber escrito código, el test no vale: corrígelo.
2. **GREEN** — escribe el **mínimo código** necesario en la capa correspondiente (models, repositories, services, middlewares, controllers, routes...) para que el test pase. Vuelve a ejecutarlo hasta que esté en verde.
3. **REFACTOR** — limpia código y test sin cambiar el comportamiento, respetando las convenciones del `CLAUDE.md`.
4. Ejecuta **toda la suite** (`npm test`). Si algo se ha roto, arréglalo antes de seguir. No avances nunca con tests en rojo.
5. **Marca la tarea** en el plan: `- [ ] **Txx**` → `- [x] **Txx**`.
6. **Commit** de la tarea (ver sección 4) con el test, el código y el plan.

Casos particulares:

- **Tarea de código + tarea de test separadas en el plan** (p. ej. `T03` implementa y `T04` testea lo mismo): hazlas juntas aplicando TDD (primero el test de `T04`, luego el código de `T03`), marca ambas y haz un solo commit que mencione los dos ids.
- **Bug**: el test que lo reproduce va primero y tiene que fallar antes de tocar el código.
- **Tareas sin código testeable** (ejecutar toda la suite, actualizar `CLAUDE.md`/`docs/`, configuración): no aplica TDD; hazlas, verifica lo que corresponda, marca el checkbox y commit.
- **Una tarea no se puede completar** (bloqueo real, contradicción con el código, decisión que solo puede tomar el usuario): no la marques, para y pregunta al usuario con `AskUserQuestion` explicando el problema. No improvises cambios de alcance.
- Si descubres trabajo necesario que no está en el plan, añádelo como nueva tarea al final de la lista (`T<n>` con la nota "añadida durante la implementación") y hazla con el mismo proceso.

## 4. Commits

Un commit por tarea (o pareja código+test), con **el test, el código y el plan** de esa tarea. Usa el comando `commit` del proyecto (Skill `commit`) para que el mensaje siga Conventional Commits, pasándole como argumento una pista con el tipo, ámbito y el id de la tarea, por ejemplo:

```
feat(services): T03 crea usuario con password hasheada. Modo automático desde implement-plan: NO pidas confirmación al usuario, haz el commit directamente.
```

**No preguntes al usuario por cada mensaje de commit**: el usuario ha autorizado los commits al invocar esta skill, así que el paso de confirmación del comando `commit` se omite. Del comando `commit` sí respeta todo lo demás:

- Stagea ficheros **por nombre** (nunca `git add -A` ni `git add .`), nunca `vendehumos.db`, `node_modules/` ni ficheros con secretos.
- Descripción en español, imperativo, minúscula inicial, sin punto final. Incluye el id de la tarea (`T03`) en la descripción o en el cuerpo.
- Termina el mensaje con la línea de atribución que indique el sistema, si la hay.

Si invocar la Skill `commit` no es posible, aplica esas mismas reglas haciendo tú el `git add <ficheros>` + `git commit` con HEREDOC.

## 5. Validar los criterios de aceptación

Cuando todas las tareas estén marcadas:

1. Ejecuta `npm test` completo.
2. Recorre los criterios `CAxx` uno a uno y **valídalos de verdad**, no por suposición:
   - Si el criterio es de tests, con la salida de `npm test`.
   - Si es de comportamiento de la API (códigos HTTP, forma del JSON, errores), arranca la API con una BBDD temporal para no tocar la real (`DB_PATH=<scratchpad>/test.db PORT=<puerto libre> npm start`, en segundo plano) y compruébalo con `curl`. Para el servidor al terminar (solo el proceso que tú arrancaste).
3. Marca cada criterio `- [x]` en cuanto lo valides.
4. Si un criterio **no se cumple**, corrígelo con el mismo ciclo TDD (test que lo demuestra → código → suite en verde) y commit; luego vuelve a validarlo. Si no se puede validar o corregir, déjalo sin marcar y explícalo en el resumen.
5. Cambia el estado del plan a `**Estado**: implementado` (o `**Estado**: implementado con pendientes` si queda algún CA sin marcar) y haz un último commit del plan (`docs(plans): valida criterios de aceptación de ...`), también sin preguntar.

## 6. Resumen final al usuario

Breve (en español), con:

- Rama creada y rama base (`development`, y si tuviste que crearla desde `main`/`master`).
- Tareas completadas (`n/n`) y nº de commits (`git log --oneline development..HEAD`).
- Criterios de aceptación validados y, si los hay, los que quedan pendientes y por qué.
- Dudas del plan que seguían pendientes y la propuesta por defecto que se aplicó, y tareas añadidas durante la implementación.
- Recordatorio de que **no se ha hecho push**.

## 7. Avisar por Slack

Al terminar la implementación (tras validar los criterios y antes de dar el resumen final), publica un mensaje en el canal `curso-cc5` (ID `C0CT545TW3T`) con la herramienta `mcp__slack__slack_post_message` (`channel_id`: `C0CT545TW3T`). Si la herramienta no está disponible (p. ej. aparece diferida), cárgala antes con `ToolSearch` (`select:mcp__slack__slack_post_message`). El mensaje, breve y en español, incluye: ruta del plan, rama, tareas completadas (`n/n`), nº de commits, criterios validados (`n/n`) y los pendientes si los hay. Indica claramente si terminó **completa** o **con pendientes**, y que no se ha hecho push. Ejemplo:

```
✅ Implementación terminada: plans/20261215-12-autenticacion-jwt.md
Rama: 12-autenticacion-jwt · 9/9 tareas · 10 commits · 7/7 criterios validados · sin push
```

Si el envío falla (token, canal, permisos), no falles la implementación: dilo en el resumen al usuario. Si te paras a mitad por un bloqueo y preguntas al usuario, **no** envíes el aviso de "terminada": solo se avisa al completar (o al cerrar con pendientes).
