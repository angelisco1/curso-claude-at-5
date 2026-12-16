# Resttek — Visión general del proyecto

## 1. ¿De qué trata?

**Resttek** es una plataforma de **gestión de restaurantes**. Cubre el ciclo completo desde que un cliente hace un pedido hasta que se le sirve:

| Quién | Qué hace | Aplicación |
| --- | --- | --- |
| **Administrador / Gerente** | Gestiona restaurantes, platos, ingredientes (stock) y empleados | `web-admin` |
| **Cocinero / Camarero** | Ven los pedidos y avanzan el estado de cada plato (cocina, barra, salón) | `web-empleados` |
| **Cliente** | Se registra, navega la carta de un restaurante, hace el pedido y sigue su estado | `web-clientes` |

Flujo de un pedido: el cliente pide → cada unidad pedida se guarda como un ítem independiente → cocina lo marca `pendiente → preparando → listo` → el camarero lo marca `entregado`.

## 2. ¿Cómo se compone?

Monorepo con **npm workspaces** (`packages/*`) formado por 5 paquetes:

| Paquete | Tipo | Descripción |
| --- | --- | --- |
| `@resttek/api` | Backend | API REST (Express 5 + TypeScript + SQLite) |
| `@resttek/web-admin` | Frontend Angular | Panel de administración |
| `@resttek/web-empleados` | Frontend Angular | App para cocina, barra y salón |
| `@resttek/web-clientes` | Frontend Angular | App de pedidos para clientes |
| `@resttek/web-shared` | Librería Angular | Login/registro, autenticación, guard e interceptores compartidos. Se consume **directamente desde el código fuente** (sin build) |

```
.
├── package.json          # workspaces + scripts de arranque
├── docs/                 # arquitectura/ y dominio/ (documentación detallada)
├── scripts/              # utilidades (seed de issues de GitHub; no forma parte de la app)
└── packages/
    ├── api/              # backend
    ├── web-admin/
    ├── web-empleados/
    ├── web-clientes/
    └── web-shared/       # librería compartida
```

### Backend (`packages/api`)

Conviven **dos estilos arquitectónicos**:

- **Hexagonal + DDD** solo para `employee` (`contexts/employee/{domain,application,infrastructure}`): entidad `Employee`, value objects `Email` y `Role`, casos de uso (`LoginUseCase`, `CreateEmployeeUseCase`, `RegisterClientUseCase`).
- **Por capas** para `restaurant`, `dish`, `ingredient` y `order`: `models → repositories → services → controllers → routes`, con interfaces planas y validación en los servicios.

Particularidades del dominio: los **clientes son `Employee`** con `role = 'cliente'` (no hay tabla de clientes) y roles válidos `admin`, `manager`, `camarero`, `cocinero`, `cliente`.

Rutas bajo `/api/v1` (`auth`, `employees`, `restaurants`, `orders`, y las públicas para clientes en `/api/v1/public/...`). Healthcheck en `GET /health`.

Tablas SQLite: `restaurants`, `employees`, `ingredients`, `dishes`, `dish_ingredients`, `orders`, `order_items` (se crean al arrancar, sin migraciones).

### Frontends

- `web-admin` y `web-empleados`: organizados por `features/<feature>/{models,pages,services,store}` con patrón **Store** (signals + `firstValueFrom`). `web-empleados` hace polling de pedidos cada 30 s.
- `web-clientes`: modelos y servicios centralizados en `core/`, único store local `CartStore` (carrito); polling por `setInterval` en los componentes (10 s en "mis pedidos", 5 s en el detalle).
- Todos los frontends hacen **proxy de `/api` → `http://localhost:3000`** (`proxy.conf.json`), por lo que no hay CORS en desarrollo.

## 3. Stack tecnológico

| Capa | Tecnologías |
| --- | --- |
| **Runtime / gestor** | Node.js 22+, npm 10+ (workspaces) |
| **Lenguaje** | TypeScript 5.9 (en todo el repo) |
| **API** | Express 5, SQLite (`sqlite3`), JWT (`jsonwebtoken`), `bcrypt`, `cors`, `dotenv`; ejecución en desarrollo con `tsx watch` (ESM, `module: nodenext`) |
| **Tests API** | Vitest 3 (unitarios; `supertest` instalado pero sin usar) |
| **Frontends** | Angular 21 (componentes standalone, signals, sin NgModules ni `zone.js`), RxJS 7.8, `lucide-angular` (iconos), `@angular/build` / CLI |
| **Estilos** | CSS propio (design system duplicado en el `styles.css` de cada app) |
| **Auth** | JWT Bearer; token y usuario en `localStorage`; `authGuard` + `authInterceptor` + `errorInterceptor` (401 → logout) |

## 4. Cómo se conectan las apps

```mermaid
flowchart LR
    subgraph Navegador["Navegador (usuarios)"]
        U1["Admin / Gerente"]
        U2["Cocinero / Camarero"]
        U3["Cliente"]
    end

    subgraph Frontends["Frontends Angular 21 (ng serve)"]
        A["web-admin<br/>:4200<br/><code>npm run dev:admin</code>"]
        E["web-empleados<br/>:4201<br/><code>npm run dev:empleados</code>"]
        C["web-clientes<br/>:4202<br/><code>npm run dev:clientes</code>"]
        S[["web-shared<br/>(librería, sin puerto)<br/>auth · guard · interceptores · login"]]
    end

    subgraph Backend["Backend"]
        API["api — Express 5<br/>:3000<br/><code>npm run dev:api</code><br/>/api/v1/* · /health"]
        DB[("SQLite<br/>packages/api/resttek.db<br/><code>npm run seed</code>")]
    end

    U1 --> A
    U2 --> E
    U3 --> C

    S -. "import desde el fuente" .-> A
    S -. "import desde el fuente" .-> E
    S -. "import desde el fuente" .-> C

    A -- "proxy /api" --> API
    E -- "proxy /api" --> API
    C -- "proxy /api" --> API

    API --> DB
```

## 5. Puertos y comandos de arranque

Todos los comandos se lanzan **desde la raíz** del repo. Primero, una sola vez:

```bash
npm install     # instala todos los paquetes (workspaces)
npm run seed    # puebla SQLite con datos de prueba (idempotente)
```

| Aplicación | Puerto | URL | Comando |
| --- | --- | --- | --- |
| **API** | `3000` | http://localhost:3000 (`/health`) | `npm run dev:api` |
| **web-admin** | `4200` | http://localhost:4200 | `npm run dev:admin` |
| **web-empleados** | `4201` | http://localhost:4201 | `npm run dev:empleados` |
| **web-clientes** | `4202` | http://localhost:4202 | `npm run dev:clientes` |
| `web-shared` | — | (librería, no se arranca) | — |

> Arranca siempre la **API primero** (cada frontend en su propia terminal). Si tocas `web-shared`, **reinicia el dev server** del frontend: no detecta los cambios automáticamente.

### Otros comandos útiles

```bash
npm test                                   # tests de la API (Vitest)
npm run build -w @resttek/web-admin        # build de un frontend (idem web-empleados / web-clientes)
```

### Credenciales de prueba (tras el seed)

La contraseña de cada usuario es **su propio email**: `admin@resttek.com`, `gerente1@resttek.com`, `cocinero1@resttek.com`, `camarero1@resttek.com`, `cliente1@resttek.com`…

## 6. Dónde profundizar

- [README.md](README.md) — puesta en marcha y primer recorrido
- [docs/arquitectura/](docs/arquitectura/) — arquitectura general, de la API y de los frontends
- [docs/dominio/](docs/dominio/) — glosario y modelo de datos
