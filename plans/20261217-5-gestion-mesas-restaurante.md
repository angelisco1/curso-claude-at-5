# Plan issue #5 — Gestión de mesas

## 1. Metadatos
- Plan: `20261217-5-gestion-mesas-restaurante` · Rama: `5-gestion-mesas-restaurante`
- Issue: #5 — https://github.com/angelisco1/curso-claude-at-5/issues/5 · Tipo: feature · Estado: implementado
- Apps: api, web-admin, web-empleados, web-clientes (las etiquetas `proyecto:*` coinciden con el código; `web-shared` no se toca)
- Ejecución: paralela (3 subagentes en fase B) · Estimación: 23 tareas · ~240 min
- Metodología: TDD, cada tarea = test + código + 1 commit (Conventional Commits en español)

## 2. Tarea
El cliente elige restaurante, indica nº de personas, ve las mesas libres con capacidad suficiente, elige una y al continuar queda ocupada y pasa a la carta. El admin gestiona las mesas (CRUD: id, número, descripción, capacidad, estado libre/ocupada/reservada). Los empleados ven y cambian el estado de las mesas y ven los pedidos de las mesas ocupadas.

## 3. Contexto
- No existe entidad mesa: `orders.table_id` es texto libre y hoy el cliente envía `tableId: null` (`web-clientes/src/app/core/services/order.service.ts`).
- La API de mesas se hace con **hexagonal + DDD** en un contexto nuevo `src/contexts/table/{domain,application,infrastructure}`, siguiendo el patrón de `contexts/employee` (entidad con constructor privado y `create()`, value objects, casos de uso con `execute()`, interfaces con prefijo `I`, cableado en `infrastructure/http/dependencies.ts`). Imports con `.js`.
- Hay que añadir el alias `@table/*` → `contexts/table/*` en `packages/api/tsconfig.json` (Vitest lo coge con `vite-tsconfig-paths`).
- Un error nuevo que deba ser 404 hay que añadirlo a `NOT_FOUND_ERRORS` en `contexts/shared/infrastructure/http/errorHandler.ts`.
- Las tablas se crean en `config/database.ts` (`CREATE TABLE IF NOT EXISTS`, sin migraciones).
- `web-empleados` muestra hoy `Mesa {{order.tableId}}` en cocina, barra y salón; con ids uuid habrá que mostrar el número.
- Diseño en `docs/Diseño_mesas_web-clientes.png`: pasos Restaurante/Mesa/Carta, leyenda, plano de mesas y panel «Tu mesa». Trae una pestaña «Tengo una reserva» que se deja **deshabilitada** (D01).

## 4. Alcance
- Incluido: contexto `table` y API CRUD, cambio de estado, listado público filtrado por personas, ocupar mesa, seed, pantallas de admin, empleados y clientes (con la pestaña de reserva deshabilitada), y docs.
- Fuera: reservas con código (pestaña solo visual y deshabilitada), liberar la mesa automáticamente al entregar el pedido, migrar a hexagonal el resto de la API, cambios en `web-shared`, e2e nuevos.

## 5. Lista de tareas
Ciclo: rojo (test fallando) → verde (código mínimo) → refactor con la suite del paquete en verde → commit con test y código.

### 5.1 Estrategia
- Fase A: `api` (contrato que consumen los tres frontends). Fase B: web-admin, web-empleados y web-clientes en paralelo, sin ficheros comunes. Fase C: docs y verificación.

### 5.2 Fase A · api
Paquete `packages/api` · Test: `npx vitest run <fichero>` desde `packages/api` · Puede tocar: `packages/api/src/contexts/table/**`, `tsconfig.json`, `errors/DomainErrors.ts`, `app.ts`, `config/database.ts`, `scripts/seed.ts`, `contexts/shared/infrastructure/http/errorHandler.ts`
- [x] T01 · ~8 min · Alias `@table` y value object `TableStatus`
  - Test: `contexts/table/domain/value-objects/TableStatus.test.ts` (nuevo): acepta libre/ocupada/reservada (normaliza mayúsculas y espacios) y rechaza otros.
  - Código: `tsconfig.json`, `TableStatus.ts`, `InvalidTableStatusError` en `DomainErrors.ts`.
  - Commit: `feat(api): añade el contexto table con el value object TableStatus`
- [x] T02 · ~10 min · Value objects `TableNumber` y `Capacity`
  - Test: `TableNumber.test.ts` y `Capacity.test.ts` (nuevos): enteros ≥ 1; rechazan 0, negativos, decimales y no numéricos.
  - Código: `domain/value-objects/TableNumber.ts`, `Capacity.ts`, `InvalidTableNumberError` e `InvalidTableCapacityError`.
  - Commit: `feat(api): añade los value objects TableNumber y Capacity`
- [x] T03 · ~12 min · Entidad `Table`
  - Test: `contexts/table/domain/Table.test.ts` (nuevo): `create` (estado inicial libre, descripción opcional), `occupy()` solo desde libre, `changeStatus()`, `canSeat(people)`, `update()`.
  - Código: `domain/Table.ts` (constructor privado + `Table.create()`), `TableNotAvailableError`.
  - Commit: `feat(api): añade la entidad de dominio Table`
- [x] T04 · ~12 min · Puerto `ITableRepository` y `CreateTableUseCase`
  - Test: `application/CreateTableUseCase.test.ts` (nuevo) con `application/mocks/MockTableRepository.ts`: crea y guarda; número duplicado en el mismo restaurante falla; mismo número en otro restaurante vale.
  - Código: `domain/ITableRepository.ts` (`findById`, `findByRestaurant`, `findByRestaurantAndNumber`, `findAvailable(restaurantId, people)`, `save`, `saveIfStatus(table, expectedStatus)`, `delete`), mock, `CreateTableUseCase.ts`, `DuplicatedTableNumberError`.
  - Commit: `feat(api): añade el caso de uso de crear mesa`
- [x] T05 · ~12 min · Casos de uso: obtener, listar, editar y borrar
  - Test: `application/TableUseCases.test.ts` (nuevo): `GetTable`, `ListTables`, `UpdateTable` (revalida y evita duplicar número), `DeleteTable`; mesa inexistente lanza `TableNotFoundError`.
  - Código: `GetTableUseCase`, `ListTablesUseCase`, `UpdateTableUseCase`, `DeleteTableUseCase`, `TableNotFoundError`.
  - Commit: `feat(api): añade los casos de uso de consulta, edición y borrado de mesas`
- [x] T06 · ~12 min · Casos de uso: estado, disponibles y ocupar
  - Test: `application/TableStatusUseCases.test.ts` (nuevo): `ChangeTableStatus` valida el estado; `ListAvailableTables` devuelve solo libres con capacidad ≥ personas (y rechaza personas < 1); `OccupyTable` ocupa y falla si ya no estaba libre (también cuando `saveIfStatus` devuelve `false`).
  - Código: `ChangeTableStatusUseCase`, `ListAvailableTablesUseCase`, `OccupyTableUseCase`.
  - Commit: `feat(api): añade los casos de uso de estado, disponibilidad y ocupación de mesas`
- [x] T07 · ~5 min · `TableNotFoundError` responde 404
  - Test: `contexts/shared/infrastructure/http/errorHandler.test.ts` (nuevo): 404 para `TableNotFoundError`, 400 para otros `AppError`.
  - Código: `errorHandler.ts` (añadir a `NOT_FOUND_ERRORS`).
  - Commit: `fix(api): devuelve 404 cuando no existe la mesa`
- [x] T08 · ~12 min · Tabla `tables` y `SqliteTableRepository`
  - Test: `contexts/table/infrastructure/SqliteTableRepository.test.ts` (nuevo, `NODE_ENV=test` antes de inicializar, como `SqliteEmployeeRepository.test.ts`): save/find, `findAvailable`, `UNIQUE(restaurant_id, number)`, delete y `saveIfStatus` (solo actualiza si el estado esperado coincide).
  - Código: `config/database.ts` (tabla `tables`), `infrastructure/SqliteTableRepository.ts` (alias SQL `snake_case` → `camelCase`).
  - Commit: `feat(api): añade el repositorio SQLite de mesas`
- [x] T09 · ~12 min · Controlador, rutas y cableado
  - Test: no aplica (no hay tests HTTP); se comprueba con `curl` tras el seed.
  - Código: `infrastructure/http/{TableController,dependencies,table.routes,table.public.routes}.ts` y montaje en `app.ts`. Personal bajo `/api/v1/restaurants/:restaurantId/tables` (`Router({ mergeParams: true })`): CRUD admin y manager; GET también camarero y cocinero; `PATCH /:id/status` admin, manager y camarero. Público: `GET /api/v1/public/restaurants/:restaurantId/tables?people=N` y `POST .../tables/:id/occupy` con `authenticate` + `authorize(['cliente'])`.
  - Commit: `feat(api): expone las rutas de mesas para el personal y los clientes`
- [x] T10 · ~6 min · Mesas en el seed
  - Test: no aplica; `npm run seed` dos veces sin error (idempotente).
  - Código: `scripts/seed.ts`, mesas de ejemplo para `rest-1` y `rest-2`.
  - Commit: `chore(api): añade mesas de ejemplo al seed`

### 5.3 Fase B · aplicaciones en paralelo (dependen de la fase A)
#### Grupo web-admin
Test: `npm run test -w @resttek/web-admin` · Puede tocar: `packages/web-admin/src/app/features/tables/**`, `app.routes.ts`, dashboard del restaurante. Seguir las reglas de accesibilidad de `docs/arquitectura/arquitectura-frontend.md`.
- [x] T11 · ~12 min · Modelo, servicio y store de mesas
  - Test: `features/tables/store/table.store.spec.ts` (nuevo): carga, crea, edita y borra actualizando la lista, con `loading`/`error`.
  - Código: `features/tables/{models,services,store}`.
  - Commit: `feat(web-admin): añade el store de mesas`
- [x] T12 · ~12 min · Listado de mesas
  - Test: `pages/table-list/table-list.component.spec.ts` (nuevo): muestra número, capacidad y estado; botón de borrar.
  - Código: `table-list` (botones reales, no `div`).
  - Commit: `feat(web-admin): añade el listado de mesas`
- [x] T13 · ~13 min · Formulario de mesa
  - Test: `pages/table-form/table-form.component.spec.ts` (nuevo): campos con `label`, validación de número y capacidad, envío.
  - Código: `table-form` (alta y edición).
  - Commit: `feat(web-admin): añade el formulario de mesas`
- [x] T14 · ~8 min · Rutas y acceso desde el panel del restaurante
  - Test: no aplica; `npm run build -w @resttek/web-admin`.
  - Código: `tables.routes.ts`, `app.routes.ts`, tarjeta «Mesas» en `restaurant-dashboard`.
  - Commit: `feat(web-admin): enlaza la gestión de mesas desde el panel`

#### Grupo web-empleados
Test: no hay; se verifica con `npm run build -w @resttek/web-empleados` · Puede tocar: `packages/web-empleados/src/app/**`
- [x] T15 · ~10 min · Modelo, servicio y store de mesas (polling 30 s como `OrderStore`)
  - Test: no aplica; build.
  - Código: `features/tables/{models,services,store}`.
  - Commit: `feat(web-empleados): añade el store de mesas`
- [x] T16 · ~13 min · Página de mesas con cambio de estado
  - Test: no aplica; build y prueba manual con `camarero1@resttek.com`.
  - Código: `features/tables/pages/mesas`: plano con leyenda, selector de estado (botones reales).
  - Commit: `feat(web-empleados): añade la página de mesas con cambio de estado`
- [x] T17 · ~12 min · Pedidos de las mesas ocupadas
  - Test: no aplica; build y prueba manual.
  - Código: cruzar `OrderStore` (`/orders/active`) con las mesas por `tableId` y mostrar los ítems con su estado.
  - Commit: `feat(web-empleados): muestra los pedidos de las mesas ocupadas`
- [x] T18 · ~8 min · Ruta, menú y número de mesa en los badges
  - Test: no aplica; build.
  - Código: `app.routes.ts`, `shell.component.{ts,html}` (`canSeeMesas`: camarero y manager), badges de cocina/barra/salón con el número.
  - Commit: `feat(web-empleados): añade el menú de mesas y muestra su número`

#### Grupo web-clientes
Test: no hay; `npm run build -w @resttek/web-clientes` · Puede tocar: `packages/web-clientes/src/app/**`
- [x] T19 · ~12 min · Servicio de mesas y mesa elegida en el `CartStore`
  - Test: no aplica; build.
  - Código: `core/models/table.model.ts`, `core/services/table.service.ts` (con `API_URL`), mesa seleccionada en `CartStore`; `order.service.ts` envía `tableId`.
  - Commit: `feat(web-clientes): añade el servicio de mesas y envía la mesa en el pedido`
- [x] T20 · ~15 min · Pantalla de elegir mesa
  - Test: no aplica; build y prueba manual con `cliente1@resttek.com`.
  - Código: `features/tables/select-table.component.ts` según el diseño: personas, mesas disponibles, leyenda, panel «Tu mesa» y «Continuar a la carta» (ocupa y navega). La pestaña «Tengo una reserva» se muestra como `<button disabled>` con indicación «Próximamente».
  - Commit: `feat(web-clientes): añade la selección de mesa por número de personas`
- [x] T21 · ~10 min · Flujo restaurante → mesa → carta
  - Test: no aplica; build y prueba manual.
  - Código: la lista de restaurantes enlaza a `restaurants/:id/mesa`; la carta redirige si no hay mesa elegida; si al ocupar la API responde 400 se avisa y se recargan las mesas.
  - Commit: `feat(web-clientes): exige elegir mesa antes de ver la carta`

### 5.4 Fase C · integración
- [x] T22 · ~12 min · Docs: `docs/dominio/modelo-datos.md` (tabla `tables`), `docs/arquitectura/arquitectura-api.md` (ahora hay dos contextos: `employee` y `table`; alias `@table`) y `CLAUDE.md` (hexagonal en `employee` y `table`; rutas y estados de mesa).
  - Commit: `docs: documenta la gestión de mesas y el contexto table`
- [x] T23 · ~5 min · Verificación final: `npm test`, tests de web-admin, build de los tres frontends y un commit por tarea en `git log`.

## 6. Criterios de aceptación
- [x] CA01 · Admin/manager crean, listan, editan y borran mesas; número duplicado en el mismo restaurante da 400; mesa inexistente da 404.
- [x] CA02 · Un cliente indica 4 personas y solo ve mesas libres con capacidad ≥ 4.
- [x] CA03 · Al pulsar «Continuar a la carta» la mesa pasa a ocupada y se abre la carta; si otra persona la ocupó antes, se avisa y no se ocupa dos veces.
- [x] CA04 · Los pedidos del cliente guardan el `tableId` de su mesa.
- [x] CA05 · Camarero y manager ven el estado de las mesas, lo cambian y ven los pedidos de las ocupadas.
- [x] CA06 · Un cocinero o un cliente no pueden cambiar el estado de una mesa (403).
- [x] CA07 · La pestaña «Tengo una reserva» aparece deshabilitada en web-clientes.
- [x] CA08 · El código de mesas vive en `contexts/table` (dominio sin dependencias de Express ni SQLite).
- [x] CA09 · Tests de la API y de web-admin en verde; los tres frontends compilan.
- [x] CA10 · Un commit por tarea y cada commit de código lleva su test.

## 7. Dudas y decisiones
### Dudas para el usuario
- D01 · ¿Entra la pestaña «Tengo una reserva»? Respuesta: se deja **deshabilitada** hasta que se implementen las reservas.
- D02 · ¿Cuándo se libera una mesa ocupada? Propuesta: solo a mano por el personal. Respuesta: de acuerdo.
- D03 · ¿Ven las mesas también los cocineros? Propuesta: no, solo camarero y manager. Respuesta: de acuerdo.

### Decisiones del agente
- DEC01 · (Revisada por petición del usuario) API de mesas con hexagonal + DDD en `contexts/table`; descartado el estilo por capas de `dish`. La tabla `tables` no lleva FK desde `orders` para no migrar.
- DEC02 · Ocupar con `ITableRepository.saveIfStatus` (`UPDATE ... WHERE status = ?`) para evitar condiciones de carrera; descartado leer y luego guardar.
- DEC03 · Sin endpoint nuevo de pedidos por mesa: web-empleados cruza `/orders/active` con las mesas.
- DEC04 · Sin tests HTTP en la API ni tests en empleados y clientes: se verifica con `curl` y `build`, como ya indica el repo.
- DEC05 · Fase A secuencial y fase B paralela porque los tres frontends dependen del contrato de la API y no comparten ficheros.
- DEC06 · El resto de la API (`dish`, `order`...) no se migra a hexagonal en esta issue.

