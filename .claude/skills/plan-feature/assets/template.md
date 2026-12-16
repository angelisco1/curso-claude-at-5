# {{titulo_del_plan}}

<!--
INSTRUCCIONES PARA EL AGENTE (borra todos los comentarios HTML del plan final):
- Sustituye cada {{placeholder}} por su contenido real.
- No elimines ni renombres ninguna sección; si una no aplica, escribe "No aplica" y di por qué.
- Las tareas y los criterios de aceptación SIEMPRE son checkboxes sin marcar: `- [ ]`.
-->

## 1. Metadatos

- **Plan**: `{{yyyyMMdd}}-{{num_issue}}-{{breve_descripcion}}`
- **Rama git**: `{{num_issue}}-{{breve_descripcion}}`
- **Issue**: #{{num_issue}}
- **Tipo**: {{feature | bugfix | refactor | docs | chore}}
- **Fecha**: {{yyyy-MM-dd}}
- **Estado**: borrador
- **Metodología**: TDD. Cada tarea = test (rojo) + código (verde) + refactor + **1 commit** con test y código juntos.
- **Capas afectadas**: {{routes, middlewares, controllers, services, repositories, models, db, tests, docs}}
- **Estimación total**: {{N tareas · ~X min}}

## 2. Tarea

<!-- Qué hay que hacer, en 2-4 frases, desde el punto de vista del resultado (no de la implementación). -->

{{descripcion_de_la_tarea}}

## 3. Contexto

<!--
Por qué hace falta y qué hay hoy en el código. Cita ficheros reales con ruta (`services/vendehumos_service.js`).
Si es un bug, añade: pasos para reproducirlo, resultado actual y resultado esperado.
Si has leído documentación del proyecto (p. ej. `docs/api/api-pagination.md`), di cuál y qué reglas aplican.
-->

{{contexto}}

## 4. Alcance

### Incluido

- {{lo_que_entra}}

### Fuera de alcance

- {{lo_que_no_entra_y_por_que}}

## 5. Lista de tareas

<!--
TDD: cada tarea incluye SU test y SU código (nunca tareas separadas de test y de código) y termina en un commit.
Cada tarea: un incremento verificable de 5-15 min (test + código). Si es más grande, divídela.
Orden: de dentro hacia fuera por capas (db → models → repositories → services → middlewares → controllers → routes).
Si una tarea rompe tests existentes, se adaptan en esa misma tarea: cada commit deja `npm test` en verde.
Tareas sin test automático posible (dependencias, cableado, docs): `Test: no aplica` + verificación manual.
Termina con documentación (si procede) y una tarea de verificación final.
-->

Ciclo de cada tarea:

1. **Rojo**: escribir el test y ejecutarlo (`npx vitest run <fichero de test>`) para verlo fallar por el motivo esperado.
2. **Verde**: escribir el código mínimo para que pase.
3. **Refactor**: limpiar respetando las convenciones del `CLAUDE.md` y volver a ejecutar `npm test` completo (todo en verde).
4. **Commit**: un único commit con el test y el código de la tarea (Conventional Commits, mensaje propuesto abajo). No se pasa a la siguiente tarea sin commit.

- [ ] **T01** · ~{{5-15}} min · {{descripcion}}
  - Test: `{{tests/capa/fichero.test.js}}` — {{casos que se escriben primero}}
  - Código: `{{fichero}}` — {{qué se implementa}}
  - Commit: `{{tipo(ámbito): descripción}}`

- [ ] **T02** · ~{{5-15}} min · {{descripcion}}
  - Test: `{{tests/capa/fichero.test.js}}` — {{casos que se escriben primero}}
  - Código: `{{fichero}}` — {{qué se implementa}}
  - Commit: `{{tipo(ámbito): descripción}}`

- [ ] **TNN** · ~5 min · Verificación final
  - Ejecutar `npm test` completo (todo en verde) y comprobar en `git log` que hay un commit por tarea.

## 6. Criterios de aceptación

<!--
Observables y verificables (comportamiento de la API, códigos HTTP, forma del JSON, tests en verde...).
Formato: `- [ ] **CA01** · Dado ... cuando ... entonces ...` (o una frase afirmativa comprobable).
-->

- [ ] **CA01** · {{criterio}}
- [ ] **CA02** · `npm test` termina en verde, con tests nuevos que cubren el cambio.
- [ ] **CA03** · El historial de la rama tiene un commit por tarea, y cada commit de código incluye su test.

## 7. Dudas y decisiones

### 7.1 Dudas para el usuario

<!--
Cosas que el agente NO puede decidir solo y que cambian el plan. Para cada una, deja una propuesta por defecto
(que es la que asume el plan hasta que el usuario responda) y el hueco para la respuesta.
Si no hay dudas, escribe "Ninguna".
-->

- **D01** · {{pregunta}}
  - Propuesta por defecto: {{propuesta}}
  - Respuesta: _pendiente_

### 7.2 Decisiones tomadas por el agente

<!-- Decisiones que el agente ha tomado por su cuenta al planificar, para que el usuario pueda revisarlas. Si no hay, escribe "Ninguna". -->

| Id | Decisión | Motivo | Alternativa descartada |
|----|----------|--------|------------------------|
| DEC01 | {{decision}} | {{motivo}} | {{alternativa}} |
