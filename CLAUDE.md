# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Resttek: plataforma de gestión de restaurantes. Monorepo con **npm workspaces** (`packages/*`): una API (`api`, Express 5 + TypeScript + SQLite) y cuatro paquetes Angular 21 (`web-admin`, `web-empleados`, `web-clientes` y la librería `web-shared`). La documentación del repo está en español; el detalle largo vive en [docs/](docs/) (`arquitectura/` y `dominio/`).

## Comandos

Todo se lanza desde la raíz (requiere Node 22+, npm 10+; un único `npm install` instala todos los paquetes):

```bash
npm run seed            # puebla SQLite con datos de prueba (idempotente, INSERT OR IGNORE)
npm run dev:api         # API en :3000 (tsx watch); healthcheck: GET /health
npm run dev:admin       # web-admin    :4200
npm run dev:empleados   # web-empleados :4201
npm run dev:clientes    # web-clientes :4202
npm test                # tests de la API (Vitest)
```

- Test individual / watch (desde `packages/api`): `npx vitest run src/services/order.service.test.ts`, `npx vitest run -t "nombre del test"`, `npm run test:watch`.
- Build de un frontend: `npm run build -w @resttek/web-admin` (idem `web-empleados`, `web-clientes`).
- No hay scripts de lint ni de typecheck. `npm test` de la raíz **solo cubre la API**: `web-admin` tiene tests de componente (Vitest + jsdom, `npm run test -w @resttek/web-admin`) y hay tests e2e con Playwright + axe en la raíz (`npm run e2e` / `npm run e2e:admin`, specs en `e2e/<app>/`, requieren la API y los datos del seed); `web-empleados` y `web-clientes` no tienen tests. Detalle y reglas de accesibilidad en [docs/arquitectura/arquitectura-frontend.md](docs/arquitectura/arquitectura-frontend.md#accesibilidad-y-tests).
- Credenciales de prueba tras el seed: la contraseña de cada usuario es **su propio email** (`admin@resttek.com`, `gerente1@resttek.com`, `cocinero1@resttek.com`, `camarero1@resttek.com`, `cliente1@resttek.com`…).
- `scripts/seed-issues.sh` crea issues de GitHub desde `scripts/issues.json` (ver `scripts/README.md`); no tiene que ver con la app.

## Arquitectura de la API (`packages/api`)

**Conviven dos estilos arquitectónicos; identifica cuál aplica antes de tocar código:**

1. **Hexagonal + DDD para `employee` y `table`** (`src/contexts/{employee,table}/{domain,application,infrastructure}`): `Employee` y `Table` son las únicas entidades de dominio reales (constructor privado + `Employee.create()` / `Table.create()`), con value objects `Email` (en `contexts/shared`), `Role`, `TableStatus`, `TableNumber` y `Capacity`. Casos de uso = una clase con `execute()` (`LoginUseCase`, `CreateEmployeeUseCase`, `OccupyTableUseCase`…). Interfaces con prefijo `I`. El cableado de dependencias está en `infrastructure/http/dependencies.ts` de cada contexto.
2. **Por capas para `restaurant`, `dish`, `ingredient`, `order`**: carpetas transversales `models/` → `repositories/` → `services/` → `controllers/` → `routes/`, un fichero por dominio. Aquí **no hay entidades con comportamiento**: son `interface` planas; la validación vive en los servicios y en funciones `normalizeX()` de los modelos (por ejemplo `normalizeDishCategory`). La interfaz del repositorio va sin prefijo `I` y en el mismo fichero que su implementación `Sqlite*Repository`. La composición de dependencias (repo → service → controller) se hace **dentro del propio fichero de rutas**.

Puntos que no son evidentes leyendo un solo fichero:

- **Los clientes son `Employee`** con `role = 'cliente'` y `restaurant_id = null`; no hay tabla de clientes. Roles válidos: `admin`, `manager` (en la UI "gerente"), `camarero`, `cocinero`, `cliente`.
- **Mesas** (`contexts/table`, tabla `tables`): estados `libre`, `ocupada` y `reservada`; `UNIQUE(restaurant_id, number)`. El cliente elige mesa por nº de personas (`GET /public/restaurants/:id/tables?people=N`) y la ocupa con `POST .../tables/:id/occupy` (atómico con `saveIfStatus`); la liberación es manual por el personal. `orders.table_id` guarda el id de la mesa, sin FK.
- **Cada unidad pedida es un `order_items` propio**: un ítem con `quantity: 3` se guarda como 3 filas de `quantity: 1` (para seguir el estado de cada una). Estados: `pendiente → preparando → listo → entregado`.
- Rutas bajo `/api/v1` (excepto `/health`); las públicas para clientes cuelgan de `/api/v1/public/...`. Los routers montados bajo `/restaurants/:restaurantId/...` necesitan `Router({ mergeParams: true })`.
- Auth: `authenticate` (JWT Bearer → `req.user`) y `authorize([roles])` en `contexts/shared/infrastructure/http/middlewares.ts`; ambos responden directamente (401/403) sin pasar por el `errorHandler`. Las rutas de `orders` no usan `authorize()`. `JWT_SECRET` tiene un valor por defecto hardcodeado en dos sitios (`middlewares.ts` y `BcryptAuthService.ts`).
- Errores: `AppError` → clases en `errors/DomainErrors.ts`. El `errorHandler` mapea el HTTP **por nombre de clase** (404 para los `*NotFoundError` listados, 401 `InvalidCredentialsError`, 400 el resto de `AppError`, 500 lo demás). Un error nuevo que deba ser 404 hay que añadirlo a esa lista. `OrderNotFoundError` no está en ella, y `OrderController` es el único que no llama a `next(error)` (hace su propio `try/catch`), así que el mismo error da 404 o 400 según el endpoint.
- Path aliases (`@config`, `@errors`, `@shared`, `@employee`, `@table`, `@models`, `@repositories`, `@services`, `@controllers`, `@routes`, `@scripts`) definidos en `tsconfig.json`. El paquete es ESM (`module: nodenext`): **los imports llevan extensión `.js`** aunque el fichero sea `.ts`.
- Base de datos: `config/database.ts` envuelve `sqlite3` con promesas (`run`/`all`/`get`) y exporta la instancia `dbConfig`. Las tablas se crean al arrancar (`CREATE TABLE IF NOT EXISTS`, sin sistema de migraciones). Usa `:memory:` si `NODE_ENV=test`, y `packages/api/resttek.db` en otro caso. Los repositorios mapean `snake_case` → `camelCase` con alias en el SQL.
- Tests: unitarios, junto al código; dobles en `contexts/employee/application/mocks/` y `repositories/mocks/`. Los tests de repositorios fijan `process.env.NODE_ENV = 'test'` antes de inicializar la BD. No hay tests HTTP (`supertest` está instalado pero sin usar).

## Arquitectura de los frontends

Angular 21, componentes standalone, signals, sin NgModules ni `zone.js`. Cada app hace proxy de `/api` → `http://localhost:3000` vía `proxy.conf.json` (`ng serve --proxy-config`); `environment.apiUrl` es `/api/v1`.

- **`web-shared`** se consume **directamente desde el fuente** (`main: src/index.ts`, sin build): contiene `AuthService`/`AuthStore` (token y usuario en `localStorage`), `authGuard`, `authInterceptor` (Bearer), `errorInterceptor` (401 → logout + `/login`), y los componentes `Login`/`Register`. Los cambios en él requieren **reiniciar el dev server** del frontend.
- **`web-admin` y `web-empleados`**: `features/<feature>/{models,pages,services,store}`. Patrón **Store**: servicio `providedIn: 'root'` con signals privadas (`_x`) expuestas con `asReadonly()`, que convierte el `Observable` del service con `firstValueFrom` y mantiene `loading`/`error`; tras crear/editar actualiza la lista con `.update()`. `OrderStore` de `web-empleados` hace polling cada 30 s.
- **`web-clientes`** es distinta: modelos/servicios centralizados en `core/`, el único store es `CartStore` (local, sin HTTP; guarda también la mesa elegida) y `tableGuard` exige elegir mesa antes de ver la carta y los componentes llaman a los services con `.subscribe()` directamente; el polling (10 s en mis pedidos, 5 s en detalle) usa `setInterval` en el componente.
- El filtrado por rol en `web-empleados` (`computed` en `ShellComponent`) solo afecta al menú; la autorización real es de la API.
- **El design system está duplicado**: `web-shared/src/lib/styles/base.css` no lo importa nadie; la copia efectiva está en el `src/styles.css` de cada app (la de `web-empleados` tiene 46 líneas extra y la de `web-admin` ya incluye el foco visible global de la issue #14). Un cambio de estilo común hay que replicarlo en las tres apps.
- Los servicios de `web-clientes` inyectan `API_URL`; los de `web-admin`/`web-empleados` importan `environment.apiUrl` directamente.
