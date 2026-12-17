# Auditoría OWASP Top 10 (2021) — `packages/api`

Fecha: 2026-12-17 · Alcance: `packages/api` (Express 5 + TypeScript + SQLite) · Tipo: revisión estática de código, solo lectura.

**Metodología.** Dos subagentes revisaron el código en paralelo: uno las categorías A01–A05 y el otro A06–A10. Este documento consolida y deduplica sus informes y ordena los hallazgos de **más a menos críticos**. El hallazgo H1 (secreto JWT) y las rutas de `orders` sin `authorize()` los he comprobado yo directamente en el código. El resto se apoya en la lectura de los agentes, que fue coincidente en los puntos solapados.

**Limitaciones.**
- No se ha ejecutado la API ni se ha explotado ninguna vulnerabilidad.
- Un hook del entorno impide leer ficheros `.env`, así que lo dicho sobre `JWT_SECRET` se basa solo en el código.
- Los datos de A06 vienen de `npm audit` (consulta al registro) y cambian con el tiempo.

## Resumen

| # | Severidad | Categoría | Hallazgo |
|---|-----------|-----------|----------|
| H1 | **Crítica** | A02 / A07 | Secreto JWT por defecto hardcodeado (y `dotenv` nunca se carga) |
| H2 | **Alta** | A01 | Rutas de `orders` sin `authorize()`: cualquier usuario cambia estados y lista pedidos de cualquier restaurante |
| H3 | **Alta** | A01 | Aislamiento multi-restaurante inexistente en `dishes` e `ingredients` |
| H4 | **Alta** | A01 | IDOR en `GET /orders/:id` |
| H5 | **Alta** | A04 / A08 | Creación de pedidos sin límite de `quantity` (DoS) |
| H6 | **Alta** | A07 / A04 | Sin rate limiting ni bloqueo en login y registro |
| H7 | **Alta** | A07 / A05 | Seed con contraseña = email (incluido el admin), sin guarda de entorno |
| H8 | Media-Alta | A06 | `body-parser` 2.2.2 vulnerable a DoS (CVSS 7.5) |
| H9 | Media | A07 / A02 | Sin política de contraseñas |
| H10 | Media | A04 / A08 | Pedidos sin validación de negocio (plato, restaurante, disponibilidad) y sin transacción |
| H11 | Media | A09 | Sin logging de eventos de seguridad ni de errores 500 |
| H12 | Media | A07 / A02 | JWT sin revocación, sin revalidar contra BD, sin `algorithms`/`iss`/`aud` |
| H13 | Media | A07 / A04 | Enumeración de usuarios (mensaje, código y tiempo de respuesta) |
| H14 | Media | A05 | CORS abierto a cualquier origen |
| H15 | Media | A01 / A04 | Datos de contacto de propietarios expuestos en endpoints públicos |
| H16 | Media | A06 | Cadena `sqlite3` → `node-gyp` → `tar` con avisos críticos/altos (solo instalación) |
| H17 | Baja | A05 | Sin `helmet`; `X-Powered-By` activo |
| H18 | Baja | A05 / A09 | `OrderController` devuelve `error.message` crudo |
| H19 | Baja | A06 | `vitest`/`vite`/`tinypool` con avisos críticos (solo desarrollo) |
| H20 | Baja | A07 / A04 | Emails sin normalizar (mayúsculas/minúsculas) |
| H21 | Baja | A04 | Paginación sin tope en `listEmployees` y listados sin paginar |
| H22 | Baja | A06 | Dependencias sin usar: `dotenv`, `supertest` |
| H23 | Baja | A06 | `proxy-addr` con aviso crítico, no explotable con la config actual |
| H24 | Baja | A09 | El seed imprime credenciales por consola |
| H25 | Baja | A08 | Sin CI/CD ni controles de integridad de dependencias |
| H26 | Informativo | A03 / A10 | `logoUrl` y entradas sin validar (riesgo latente, no explotable hoy) |

### Cobertura por categoría

| Categoría | Resultado |
|-----------|-----------|
| A01 Broken Access Control | H2, H3, H4, H15 |
| A02 Cryptographic Failures | H1, H9, H12 |
| A03 Injection | **Sin hallazgos confirmados** (consultas parametrizadas) |
| A04 Insecure Design | H5, H6, H10, H13, H15, H20, H21 |
| A05 Security Misconfiguration | H7, H14, H17, H18 |
| A06 Vulnerable and Outdated Components | H8, H16, H19, H22, H23 |
| A07 Identification and Authentication Failures | H1, H6, H7, H9, H12, H13, H20 |
| A08 Software and Data Integrity Failures | H5, H10, H25 (sin deserialización insegura ni mass assignment) |
| A09 Security Logging and Monitoring Failures | H11, H18, H24 |
| A10 Server-Side Request Forgery | **Sin hallazgos** (la API no hace peticiones salientes) |

---

## Hallazgos críticos

### H1. Secreto JWT por defecto hardcodeado — **Crítica** (A02 / A07)

- **Ubicación:**
  - `packages/api/src/contexts/shared/infrastructure/http/middlewares.ts:4`
  - `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts:5`
  - `packages/api/package.json` declara `dotenv`, pero no se importa en ningún fichero de `src`.
- **Evidencia:**
  ```ts
  const JWT_SECRET: string = process.env.JWT_SECRET || 'super-secret-resttek-key'
  ```
- **Impacto:** si `JWT_SECRET` no está definida en el entorno del proceso, el secreto es público. Cualquiera puede firmar con HS256 un token `{ id: 'x', role: 'admin', restaurantId: null }` y obtener control total: crear empleados, administrar restaurantes, etc. `authenticate` solo verifica la firma y no consulta la BD. Como `dotenv` no se carga, un `JWT_SECRET` escrito en un `.env` tampoco se aplicaría. Solo valdría si se exporta en el entorno. No hay validación de arranque que avise.
- **Recomendación:**
  - Eliminar el valor por defecto y abortar el arranque si la variable falta o es corta (menos de 32 bytes aleatorios).
  - Centralizar el secreto en un único módulo de configuración, porque hoy está duplicado.
  - Cargar `dotenv/config` en `server.ts`, o quitar la dependencia.
  - Rotar el secreto.

---

## Hallazgos de severidad alta

### H2. Rutas de `orders` sin `authorize()` — **Alta** (A01)

- **Ubicación:**
  - `packages/api/src/routes/order.routes.ts:14-18` (solo `authenticate`)
  - `packages/api/src/controllers/order.controller.ts` (`getActiveOrders`, `updateItemStatus`)
  - `packages/api/src/services/order.service.ts:69-84`
- **Evidencia:**
  ```ts
  router.get('/active', authenticate, orderController.getActiveOrders.bind(orderController))
  router.patch('/:orderId/items/:itemId/status', authenticate, orderController.updateItemStatus.bind(orderController))
  ```
- **Impacto:** el registro es público y entrega un token con rol `cliente`, así que cualquiera puede explotarlo:
  - `GET /api/v1/orders/active?restaurantId=<cualquiera>` lista los pedidos activos de cualquier restaurante, con `clientId`, `tableId` y `notes` de otros clientes.
  - `PATCH /orders/:orderId/items/:itemId/status` cambia el estado de cualquier ítem, incluso hacia atrás (`entregado` → `pendiente`). No hay máquina de estados ni comprobación de rol. Esto sabotea la cocina.
  - El filtro por rol de `web-empleados` solo afecta al menú.
- **Recomendación:**
  - Añadir `authorize(['admin','manager','camarero','cocinero'])` a esas rutas.
  - Comprobar que `req.user.restaurantId` coincide con el restaurante del pedido, salvo para `admin`.
  - Validar las transiciones `pendiente → preparando → listo → entregado` según el rol.

### H3. Sin aislamiento multi-restaurante en `dishes` e `ingredients` — **Alta** (A01)

- **Ubicación:**
  - `packages/api/src/routes/dish.routes.ts:14-18` e `ingredient.routes.ts:14-18`
  - `packages/api/src/controllers/dish.controller.ts:35-71`
  - `packages/api/src/controllers/ingredient.controller.ts:32-65`
  - `packages/api/src/services/dish.service.ts:48-78` e `ingredient.service.ts:39-65`
- **Evidencia:** `authorize(['admin','manager'])` comprueba el rol, pero nunca se compara `req.params.restaurantId` con `req.user.restaurantId`. `update` y `delete` actúan solo por `:id`. El `restaurantId` del token solo se usa en `restaurant.controller.ts:41`.
- **Impacto:**
  - Un `manager` del restaurante A puede crear, editar y borrar platos del restaurante B. Así puede cambiar precios o borrar la carta de la competencia.
  - Camareros y cocineros pueden leer platos e ingredientes (stock incluido) de otros restaurantes.
  - Un plato puede referenciar ingredientes de otro restaurante (`dish.repository.ts:71-77` solo depende de la clave foránea).
- **Recomendación:**
  - Crear un middleware `authorizeRestaurant` que exija `role === 'admin' || user.restaurantId === req.params.restaurantId`.
  - Consultar siempre por `id AND restaurant_id` en servicios y repositorios.
  - Validar que los ingredientes de un plato pertenecen al mismo restaurante.

### H4. IDOR en `GET /orders/:id` — **Alta** (A01)

- **Ubicación:**
  - `packages/api/src/routes/order.routes.ts:17`
  - `packages/api/src/controllers/order.controller.ts:57-68`
  - `packages/api/src/services/order.service.ts:57-63`
- **Impacto:** cualquier usuario autenticado lee cualquier pedido por id: cliente, mesa, notas, platos y precios. Los UUID dificultan el enumerado, pero los ids se obtienen vía H2 (`/orders/active`), logs o URLs compartidas.
- **Recomendación:** permitir el acceso solo si `order.clientId === user.id`, o si el usuario es personal del mismo restaurante, o `admin`. Responder 404 en los demás casos.

### H5. Creación de pedidos sin límite de `quantity` (DoS) — **Alta** (A04 / A08)

- **Ubicación:** `packages/api/src/services/order.service.ts:26-37` y `packages/api/src/repositories/order.repository.ts:50-55`.
- **Evidencia:**
  ```ts
  for (const item of request.items) {
    for (let i = 0; i < item.quantity; i++) { items.push({ ... }) }
  }
  ```
- **Impacto:** cualquier cliente registrado puede enviar `quantity: 1e9` o miles de ítems. El servidor reserva memoria y hace un INSERT por unidad, con lo que bloquea el event loop o agota la memoria. Con `quantity` negativa o no numérica se crea un pedido vacío. Con `items` ausente se lanza un `TypeError`.
- **Recomendación:** validar que `items` es un array con tope (por ejemplo ≤ 50), que `quantity` es un entero entre 1 y N (por ejemplo ≤ 20), que `notes` tiene longitud máxima y que `dishId` es un string. Añadir rate limiting (H6).

### H6. Sin rate limiting ni protección contra fuerza bruta — **Alta** (A07 / A04)

- **Ubicación:** `packages/api/src/app.ts:16-17` y `packages/api/src/contexts/employee/infrastructure/http/auth.routes.ts:6-7`. No hay `express-rate-limit` ni equivalente en `package.json`.
- **Impacto:**
  - `POST /auth/login` admite intentos ilimitados, sin bloqueo ni retardo. Combinado con H7 y H9, las credenciales se adivinan al instante.
  - `POST /auth/register` es público y sin límite. Se pueden crear cuentas masivamente, y cada una cuesta un hash bcrypt (consumo de CPU y crecimiento de la BD).
- **Recomendación:**
  - Usar `express-rate-limit` en `/auth/*` (por IP y por email) y límites globales más laxos.
  - Aplicar un bloqueo progresivo tras N fallos.
  - Valorar un CAPTCHA en el registro.

### H7. Seed con credenciales por defecto (contraseña = email) — **Alta, condicional** (A07 / A05)

- **Ubicación:** `packages/api/src/scripts/seed.ts:22` (admin) y `:51` (resto); script `seed` en `packages/api/package.json`.
- **Evidencia:**
  ```ts
  passwordHash: await authService.hashPassword('admin@resttek.com'),
  ...
  passwordHash: await authService.hashPassword(emp.email),
  ```
- **Impacto:** si el seed se ejecuta contra una BD real, existe un `admin` (y `manager`, etc.) con credenciales públicas, documentadas en `CLAUDE.md`. El script no comprueba `NODE_ENV` y es idempotente. Es condicional a que se ejecute fuera de desarrollo.
- **Recomendación:** que el seed se niegue a ejecutarse con `NODE_ENV=production`. Leer la contraseña del admin de una variable de entorno y generar contraseñas aleatorias para el resto. Forzar el cambio de contraseña en el primer login.

---

## Hallazgos de severidad media

### H8. `body-parser` 2.2.2 vulnerable (DoS) — **Media-Alta** (A06)

- **Ubicación:** dependencia transitiva de `express` 5.2.1 (`package-lock.json`), usada en `packages/api/src/app.ts:17` (`express.json()`).
- **Detalle:** GHSA-27r3-jxmh-p828 (CVSS 7.5): DoS con bytes sobrantes tras un cuerpo comprimido. Se corrige con `body-parser` ≥ 2.4.0. Hay también un aviso bajo, GHSA-v422-hmwv-36x6.
- **Impacto:** un atacante sin autenticación podría tumbar el proceso con una petición manipulada a cualquier ruta.
- **Recomendación:** `npm update express body-parser` (o `npm audit fix`) y volver a ejecutar `npm audit`.

### H9. Sin política de contraseñas — **Media** (A07 / A02)

- **Ubicación:**
  - `packages/api/src/contexts/employee/application/RegisterClientUseCase.ts:38`
  - `packages/api/src/contexts/employee/application/CreateEmployeeUseCase.ts:28`
  - `packages/api/src/contexts/employee/domain/Employee.ts:43-52` (solo exige hash no vacío)
  - `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts:6-11`
- **Impacto:**
  - Se aceptan contraseñas de 1 carácter o iguales al email.
  - Con `password` ausente, `bcrypt.hash(undefined)` lanza un error y la API responde 500.
  - bcrypt trunca a 72 bytes.
  - Facilita la fuerza bruta (H6).
- **Recomendación:** validar tipo `string`, longitud entre 12 y 72, y rechazar contraseñas comunes o iguales al email. Valorar subir bcrypt de 10 a 12 rondas, o usar argon2.

### H10. Pedidos sin validación de negocio y sin transacción — **Media** (A04 / A08)

- **Ubicación:** `packages/api/src/services/order.service.ts:21-51` y `packages/api/src/repositories/order.repository.ts:44-56`.
- **Impacto:**
  - Solo se comprueba que `restaurantId` no esté vacío. No se verifica que el restaurante exista, que `dishId` pertenezca a él, que el plato esté `available` ni que `tableId` sea válido.
  - El INSERT del pedido y los de sus ítems no van en una transacción. Si un `dishId` no existe, la clave foránea falla a mitad y queda un pedido huérfano o incompleto.
  - El precio sí viene de la BD (join), así que no es manipulable por el cliente.
- **Recomendación:** validar contra la BD restaurante, platos y disponibilidad, y envolver la creación en `BEGIN/COMMIT`.

### H11. Sin logging de seguridad ni de errores — **Media** (A09)

- **Ubicación:**
  - `packages/api/src/app.ts:16-33` (sin logger de peticiones)
  - `packages/api/src/contexts/shared/infrastructure/http/middlewares.ts:10-41` (401/403 sin registrar)
  - `packages/api/src/contexts/employee/application/LoginUseCase.ts:31-38` (login fallido sin registrar)
  - `packages/api/src/contexts/shared/infrastructure/http/errorHandler.ts:32` (el 500 descarta `err`)
  - `packages/api/src/controllers/order.controller.ts` (los `catch` tragan el error)
- **Impacto:** la fuerza bruta, los tokens manipulados, los accesos denegados y las altas de cuentas son invisibles. Un 500 no deja rastro para diagnóstico ni análisis forense. No hay monitorización ni alertas.
- **Recomendación:** añadir un logger estructurado (por ejemplo `pino`) con `requestId`. Registrar login correcto y fallido (email e IP, nunca la contraseña), 401/403, altas de empleados, cambios de rol y borrados. Loguear `err` en el `errorHandler` y alertar sobre picos de 401 y 5xx.

### H12. Gestión de sesión JWT débil — **Media** (A07 / A02)

- **Ubicación:** `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts:18` y `packages/api/src/contexts/shared/infrastructure/http/middlewares.ts:25-26`.
- **Evidencia:**
  ```ts
  jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' })
  const decoded = jwt.verify(token, JWT_SECRET); req.user = decoded
  ```
- **Impacto:**
  - No hay revocación ni refresh token. Un empleado dado de baja o con el rol cambiado conserva su acceso hasta 8 h, porque `role` y `restaurantId` viajan en el token y nunca se revalidan contra la BD.
  - `verify` no fija `algorithms`, `issuer` ni `audience`. Con `jsonwebtoken` 9 y un secreto string no es explotable hoy, pero conviene fijarlos.
  - `req.user` es `any` y el payload no se valida.
  - El frontend guarda el token en `localStorage`, por lo que un XSS lo robaría.
- **Recomendación:** `jwt.verify(token, secret, { algorithms: ['HS256'], issuer, audience })`. Reducir la expiración a 15–60 min con refresh token rotatorio. Rechazar tokens de usuarios borrados o con rol cambiado (por ejemplo con un `tokenVersion` en BD). Tipar el payload.

### H13. Enumeración de usuarios — **Media** (A07 / A04)

- **Ubicación:**
  - `packages/api/src/contexts/employee/application/RegisterClientUseCase.ts:33-36` responde "Email is already in use".
  - `packages/api/src/contexts/employee/application/LoginUseCase.ts:29-38`: si el usuario no existe responde 401 sin ejecutar bcrypt, así que el tiempo de respuesta difiere. Con email existente y `password` ausente, `bcrypt.compare(undefined, …)` lanza una excepción y se responde 500 en vez de 401.
- **Impacto:** se puede saber qué emails están registrados (empleados y clientes) por el mensaje, el código de estado o el tiempo. Eso alimenta ataques dirigidos.
- **Recomendación:** validar tipos antes de operar y responder siempre un 401 genérico. Ejecutar un `bcrypt.compare` contra un hash ficticio cuando el usuario no existe. En el registro, responder igual en todos los casos o aceptar la fuga de forma consciente.

### H14. CORS abierto a cualquier origen — **Media** (A05)

- **Ubicación:** `packages/api/src/app.ts:16` (`app.use(cors())`).
- **Impacto:** `Access-Control-Allow-Origin: *`. La autenticación va por cabecera Bearer y no por cookies, así que no hay CSRF clásico. Aun así amplía la superficie, por ejemplo para usar tokens robados desde cualquier sitio.
- **Recomendación:** lista blanca de orígenes configurable por variable de entorno (los tres frontends) con `cors({ origin: [...] })`.

### H15. Datos de contacto de propietarios expuestos — **Media** (A01 / A04)

- **Ubicación:**
  - `packages/api/src/routes/restaurant.public.routes.ts:13-14`
  - `packages/api/src/routes/restaurant.routes.ts:15-16`
  - `packages/api/src/controllers/restaurant.controller.ts:80-93`
- **Impacto:** `toJSON` devuelve `email`, `phone`, `ownerFirstName` y `ownerLastName`. Los endpoints públicos lo sirven sin autenticación, así que cualquiera obtiene los datos de todos los propietarios (spam, phishing). Además, `GET /restaurants` y `/restaurants/:id` solo exigen `authenticate`, aunque ya existen rutas públicas equivalentes.
- **Recomendación:** usar un DTO público reducido (`id`, `name`, `address`, `logoUrl`) y dejar los datos del propietario solo para roles autorizados.

### H16. Cadena `sqlite3` → `node-gyp` → `tar` con avisos — **Media** (A06)

- **Ubicación:** `packages/api/package.json` (`sqlite3 ^5.1.7`).
- **Detalle:** `npm audit` marca `sqlite3` como "high, direct" y propone `sqlite3@6.0.1` (cambio mayor). `tar` 6.2.1 aparece como crítica (extracción y DoS), y también `brace-expansion`, `ip-address`, `semver` y `qs`. En total, `npm audit -w @resttek/api` reporta 26 vulnerabilidades (5 críticas, 11 altas, 7 moderadas, 3 bajas). Solo producción (`--omit=dev`): 16 (2 críticas, 6 altas, 6 moderadas, 2 bajas).
- **Impacto:** son dependencias de la compilación nativa en `npm install`, no del runtime. El riesgo es de cadena de suministro en instalación o CI, no explotación remota de la API en marcha.
- **Recomendación:** valorar subir a `sqlite3@6` o migrar a `better-sqlite3`, y usar binarios precompilados.

---

## Hallazgos de severidad baja

### H17. Sin `helmet`; `X-Powered-By` activo — **Baja** (A05)
- **Ubicación:** `packages/api/src/app.ts:14-17`.
- **Impacto:** faltan HSTS, `X-Content-Type-Options`, etc., y se expone `X-Powered-By: Express` (fingerprinting). El servidor escucha en todas las interfaces sin TLS (`server.ts`), lo que exige terminar TLS en un proxy.
- **Recomendación:** `helmet()` y `app.disable('x-powered-by')`. Fijar el límite de `express.json()` de forma explícita (hoy usa el valor por defecto de 100 kb).

### H18. `error.message` crudo en `OrderController` — **Baja** (A05 / A09)
- **Ubicación:** `packages/api/src/controllers/order.controller.ts:20-21` y `:79-80`.
- **Evidencia:** `res.status(400).json({ error: error.message })`.
- **Impacto:** filtra mensajes internos (`SQLITE_CONSTRAINT: FOREIGN KEY constraint failed`, `request.items is not iterable`) y convierte cualquier excepción en un 400, en vez de un 500. No hay stack traces expuestos: el `errorHandler` central devuelve un 500 genérico.
- **Recomendación:** delegar en `next(error)` y en el `errorHandler`.

### H19. `vitest`/`vite`/`tinypool` con avisos críticos (solo desarrollo) — **Baja** (A06)
- **Ubicación:** `packages/api/package.json` (`vitest ^3.1.1`).
- **Detalle:** GHSA-5xrq-8626-4rwp (CVSS 9.8, lectura y ejecución de ficheros con el servidor Vitest UI), RCE y `fs.deny` bypass en Vite con servidor expuesto en red, y prototype pollution en Tinypool.
- **Impacto:** solo afecta a máquinas de desarrollo o CI si se exponen esos servidores. `vitest run` no abre UI.
- **Recomendación:** actualizar `vitest` a ≥ 4.1.12.

### H20. Emails sin normalizar — **Baja** (A07 / A04)
- **Ubicación:** `packages/api/src/contexts/shared/domain/value-objects/Email.ts:6-11`, `packages/api/src/contexts/employee/infrastructure/SqliteEmployeeRepository.ts:19` y `packages/api/src/config/database.ts:108`.
- **Impacto:** el `UNIQUE` de SQLite distingue mayúsculas, así que `Admin@resttek.com` y `admin@resttek.com` son cuentas distintas. Permite duplicados y suplantación visual.
- **Recomendación:** `trim().toLowerCase()` en el value object y `COLLATE NOCASE` en la columna.

### H21. Paginación sin tope — **Baja** (A04)
- **Ubicación:** `packages/api/src/contexts/employee/infrastructure/http/EmployeeController.ts:38-42` y `packages/api/src/routes/restaurant.public.routes.ts:13`.
- **Impacto:** `limit` no tiene máximo (solo `admin`), y `parseInt('-1') || 10` da `-1`, que en SQLite significa "sin límite". Los listados públicos y `/orders/active` no paginan.
- **Recomendación:** acotar `limit` a [1, 100], `offset ≥ 0`, y paginar los listados.

### H22. Dependencias sin usar — **Baja** (A06)
- **Ubicación:** `packages/api/package.json`: `dotenv`, `supertest` y `@types/supertest`.
- **Impacto:** aumentan la superficie de ataque sin aportar nada (`supertest` arrastra `form-data` con un aviso alto). `dotenv` además induce a pensar que `.env` se carga (ver H1).
- **Recomendación:** eliminarlas, o usarlas (cargar `dotenv`, escribir tests HTTP).

### H23. `proxy-addr` con aviso crítico, no explotable hoy — **Baja** (A06)
- **Detalle:** GHSA-jqcg-44mw-7w3h (suplantación de IP, CVSS 9.1) afecta a `proxy-addr` 1.1.0–2.0.7, usado por `express`.
- **Impacto:** solo importa si se configura `trust proxy`, y `app.ts` no lo hace. Se volverá relevante al añadir rate limiting por IP detrás de un proxy (H6).
- **Recomendación:** actualizar igualmente.

### H24. El seed imprime credenciales por consola — **Baja** (A09)
- **Ubicación:** `packages/api/src/scripts/seed.ts:27`, `:56` y `:206-216`.
- **Impacto:** las contraseñas quedan en logs de CI o despliegue. Hoy ya son públicas (H7), pero la práctica empeora si se cambian por reales.
- **Recomendación:** imprimir solo qué cuentas se crean, sin contraseñas.

### H25. Sin CI/CD ni controles de integridad — **Baja** (A08)
- **Detalle:** no existe `.github/` ni otro pipeline, ni `.npmrc`, ni `engines`, ni `npm audit` automático. El `package-lock.json` sí existe (lockfileVersion 3 con `integrity`), pero nada obliga a usar `npm ci`.
- **Recomendación:** añadir CI con `npm ci` y `npm audit --omit=dev`, y Dependabot o Renovate.

### H26. `logoUrl` y entradas sin validar — **Informativo** (A03 / A10)
- **Ubicación:** `packages/api/src/controllers/restaurant.controller.ts:17,72` y `packages/api/src/services/restaurant.service.ts:49`.
- **Detalle:**
  - `logoUrl` se guarda sin validar esquema ni host. El servidor nunca lo resuelve, así que **no hay SSRF hoy**. El riesgo está en cómo lo renderizan los frontends.
  - Los campos de texto (nombres, notas, descripciones) se guardan sin sanitizar. Angular escapa por defecto, así que no es explotable en el front actual.
  - Faltan validaciones de tipo en body y query (`req.body.email`, `req.query.role`, numéricos). Un objeto o array podría provocar errores de binding en sqlite3 (dudoso, no verificado).
  - `restaurantId` en `POST /employees` no se valida contra la existencia del restaurante (la clave foránea da un 500 genérico).
- **Recomendación:** introducir un esquema de validación (por ejemplo `zod`) en los controladores. Si en el futuro el servidor descarga o procesa `logoUrl`, exigir `https` y bloquear rangos privados.

---

## Categorías sin hallazgos y aspectos correctos

- **A03 Injection:** no hay inyección SQL. Todos los repositorios (`dish`, `ingredient`, `order`, `restaurant`, `SqliteEmployeeRepository`) usan placeholders `?`, incluidos `LIMIT ? OFFSET ?` y `WHERE role = ?`. El SQL dinámico está solo en las migraciones estáticas de `config/database.ts`. No hay `eval`, `child_process`, plantillas ni NoSQL.
- **A10 SSRF:** `packages/api/src` no hace peticiones salientes (`fetch`, `axios`, `http.request`, `got`…) y ninguna ruta recibe URLs para consumirlas. Los avisos de `ip-address` ("SSRF") de `npm audit` pertenecen a la cadena de compilación de `sqlite3`, no al runtime.
- **A08 (parcial):** no hay deserialización insegura ni mass assignment. Los controladores construyen los DTO con campos explícitos.
- **Registro público:** fuerza `role: 'cliente'` y `restaurantId: null` (`RegisterClientUseCase.ts:46-47`). La creación de empleados con cualquier rol queda limitada a `admin`.
- **Contraseñas:** se almacenan con bcrypt con sal. Ninguna respuesta devuelve `passwordHash`.
- **Errores:** el `errorHandler` central devuelve un 500 genérico, sin stack traces.
- **Precios:** el cliente no envía el precio. `dishPrice` viene de la BD.
- **Dependencias directas:** `bcrypt` 6.0.0, `jsonwebtoken` 9.0.3, `cors` 2.8.6 y `express` 5.2.1 no tienen avisos directos y están en versiones recientes.
- **Base de datos:** `resttek.db` está en `.gitignore` y no está versionada.

## Prioridad de corrección sugerida

1. **Inmediato:** H1 (secreto JWT), H2–H4 (control de acceso en `orders`, `dishes`, `ingredients`).
2. **Corto plazo:** H5, H6, H7, H8 y H9 (validación de entrada, rate limiting, seed, `npm update`, política de contraseñas).
3. **Medio plazo:** H10–H16 (logging, sesión JWT, CORS, DTOs públicos, transacciones).
4. **Mantenimiento:** H17–H26.
