# {{titulo_del_plan}}

<!--
INSTRUCCIONES PARA EL AGENTE (borra todos los comentarios HTML del plan final):
- Sustituye cada {{placeholder}} por su contenido real.
- No elimines ni renombres ninguna sección; si una no aplica, escribe "No aplica" y di por qué.
- Las tareas y los criterios de aceptación SIEMPRE son checkboxes sin marcar: `- [ ]`.
- Las tareas se agrupan por aplicación (paquete del monorepo). Cada grupo debe poder implementarlo un subagente por su cuenta.
- Si el plan solo afecta a una aplicación, deja un único grupo y marca la ejecución como secuencial.
-->

## 1. Metadatos

- **Plan**: `{{yyyyMMdd}}-{{num_issue}}-{{breve_descripcion}}`
- **Rama git**: `{{num_issue}}-{{breve_descripcion}}`
- **Issue**: #{{num_issue}} — {{url_de_la_issue}}
- **Tipo**: {{feature | bugfix | refactor | docs | chore}}
- **Fecha**: {{yyyy-MM-dd}}
- **Estado**: borrador
- **Metodología**: TDD. Cada tarea = test (rojo) + código (verde) + refactor + **1 commit** con test y código juntos.
- **Aplicaciones afectadas**: {{api, web-shared, web-admin, web-empleados, web-clientes (solo las que se tocan)}}
- **Ejecución**: {{paralela (N subagentes, uno por grupo de la fase B) | secuencial (un único grupo)}}
- **Estimación total**: {{N tareas · ~X min}}

## 2. Tarea

<!-- Qué hay que hacer, en 2-4 frases, desde el punto de vista del resultado (no de la implementación). -->

{{descripcion_de_la_tarea}}

## 3. Contexto

<!--
Por qué hace falta y qué hay hoy en el código. Cita ficheros reales con ruta (`packages/api/src/services/order.service.ts`).
Si es un bug, añade: pasos para reproducirlo, resultado actual y resultado esperado.
Si has leído documentación del proyecto (p. ej. `docs/arquitectura/arquitectura-frontend.md`), di cuál y qué reglas aplican.
Resume lo que aporta la issue (cuerpo, etiquetas, comentarios relevantes).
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
Los ids (T01, T02...) son únicos en todo el plan, no se reinician por grupo.
Orden dentro de cada grupo: de dentro hacia fuera por capas (según la arquitectura de la app).
Si una tarea rompe tests existentes, se adaptan en esa misma tarea: cada commit deja los tests de su paquete en verde.
Tareas sin test automático posible (dependencias, cableado, docs): `Test: no aplica` + verificación manual.
REGLA DE PARALELISMO: dos grupos de la fase B no pueden tocar los mismos ficheros ni depender el uno del otro.
Lo que sea común (contrato de la API que consumen los frontends, web-shared, package.json/package-lock de la raíz,
CLAUDE.md, docs/, e2e/) va a la fase A (antes) o a la fase C (después), nunca a un grupo paralelo.
Elimina las fases que no apliquen (di "No aplica") pero conserva la numeración.
-->

Ciclo de cada tarea:

1. **Rojo**: escribir el test y ejecutarlo con el comando de test de su paquete (`{{comando de test del paquete, p. ej. npx vitest run <fichero> en packages/api}}`) para verlo fallar por el motivo esperado.
2. **Verde**: escribir el código mínimo para que pase.
3. **Refactor**: limpiar respetando las convenciones del `CLAUDE.md` y volver a ejecutar toda la suite de ese paquete (todo en verde).
4. **Commit**: un único commit con el test y el código de la tarea (Conventional Commits, mensaje propuesto abajo). No se pasa a la siguiente tarea sin commit.

### 5.1 Estrategia de ejecución

<!-- Explica en pocas líneas el orden de las fases y por qué los grupos de la fase B son independientes. -->

- **Fase A · previa (secuencial)**: {{grupo(s) que hay que integrar antes que el resto, o "No aplica"}}
- **Fase B · aplicaciones en paralelo**: {{grupos independientes entre sí, uno por subagente, o "No aplica (una sola aplicación)"}}
- **Fase C · integración (secuencial)**: {{docs, e2e, verificación final}}

### 5.2 Fase A · Previa

<!-- Si no aplica, escribe "No aplica" y por qué. -->

#### Grupo `{{app_o_paquete}}`

- **Paquete**: `{{packages/xxx}}` · **Test**: `{{comando}}` · **Puede tocar**: `{{rutas}}`

- [ ] **T01** · ~{{5-15}} min · {{descripcion}}
  - Test: `{{ruta/fichero.test.ts}}` (nuevo | existente) — {{casos que se escriben primero}}
  - Código: `{{fichero}}` — {{qué se implementa}}
  - Commit: `{{tipo(ámbito): descripción}}`

### 5.3 Fase B · Aplicaciones en paralelo

<!-- Un bloque `#### Grupo` por aplicación. Repite el bloque tantas veces como aplicaciones haya. -->

#### Grupo `{{app}}`

- **Paquete**: `{{packages/xxx}}` · **Test**: `{{comando}}` · **Puede tocar**: `{{rutas}}` · **Depende de**: {{fase A | nada}}

- [ ] **T02** · ~{{5-15}} min · {{descripcion}}
  - Test: `{{ruta/fichero.test.ts}}` (nuevo | existente) — {{casos que se escriben primero}}
  - Código: `{{fichero}}` — {{qué se implementa}}
  - Commit: `{{tipo(ámbito): descripción}}`

#### Grupo `{{otra_app}}`

- **Paquete**: `{{packages/xxx}}` · **Test**: `{{comando}}` · **Puede tocar**: `{{rutas}}` · **Depende de**: {{fase A | nada}}

- [ ] **T03** · ~{{5-15}} min · {{descripcion}}
  - Test: `{{ruta/fichero.test.ts}}` (nuevo | existente) — {{casos que se escriben primero}}
  - Código: `{{fichero}}` — {{qué se implementa}}
  - Commit: `{{tipo(ámbito): descripción}}`

### 5.4 Fase C · Integración

<!-- Documentación (CLAUDE.md/docs/), e2e y la verificación final. La hace quien integra, tras fusionar los grupos. -->

- [ ] **TNN** · ~5 min · Verificación final
  - Ejecutar los tests de todos los paquetes afectados (todo en verde), construir los frontends afectados y comprobar en `git log` que hay un commit por tarea.

## 6. Criterios de aceptación

<!--
Observables y verificables (comportamiento de la API, códigos HTTP, forma del JSON, comportamiento de la UI, tests en verde...).
Formato: `- [ ] **CA01** · Dado ... cuando ... entonces ...` (o una frase afirmativa comprobable).
-->

- [ ] **CA01** · {{criterio}}
- [ ] **CA02** · Los tests de cada paquete afectado terminan en verde, con tests nuevos que cubren el cambio.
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
