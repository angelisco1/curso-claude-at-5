# RestTek - Web Clientes

Aplicación Angular para que los clientes de un restaurante consulten la carta, hagan pedidos y sigan su estado.

## Requisitos

- Node.js 22+
- npm 10+

## Instalación

```bash
npm install
```

## Desarrollo

Para iniciar el servidor de desarrollo:

```bash
npm start
```

La aplicación estará disponible en `http://localhost:4202`

## Funcionalidades

### Restaurantes
- Listado de restaurantes disponibles.

### Mesa
- Antes de ver la carta, el cliente indica el nº de personas, ve las mesas libres con capacidad suficiente y elige una; al pulsar «Continuar a la carta» la mesa queda ocupada. La pestaña «Tengo una reserva» aparece deshabilitada («Próximamente»).
- El pedido se envía con el `tableId` de la mesa elegida. La mesa se guarda solo en memoria: al recargar la página hay que volver a elegir.

### Carta
- Consulta de la carta de un restaurante (platos por categoría: entrante, principal, postre, bebida).

### Carrito
- Añadir platos al carrito y confirmar el pedido.
- El carrito es local (no se persiste vía API) y se vacía automáticamente si se añade un plato de un restaurante distinto al que ya había en curso.

### Pedidos
- "Mis pedidos": listado de los pedidos del cliente autenticado, con auto-refresco cada 10 segundos.
- Detalle de un pedido con el estado de cada ítem (`pendiente`, `preparando`, `listo`, `entregado`).

## Estructura del Proyecto

```
src/app/
├── core/
│   ├── layout/      # Shell component (navegación)
│   ├── guards/        # tableGuard (exige mesa elegida antes de la carta)
│   ├── models/       # Interfaces de Restaurant, Dish, Order, Table
│   ├── services/     # RestaurantService, DishService, OrderService, TableService (API calls)
│   └── store/         # CartStore (carrito y mesa elegida, local, sin HTTP)
└── features/
    ├── restaurants/   # Listado de restaurantes
    ├── tables/        # Elección de mesa por nº de personas
    ├── menu/          # Carta de un restaurante
    ├── cart/           # Carrito y confirmación de pedido
    └── orders/         # Mis pedidos y detalle de pedido
```

A diferencia de `web-admin` y `web-empleados`, la mayoría de componentes de `features/` consumen los servicios HTTP directamente con `.subscribe()` en vez de pasar por un store: el único store con estado es `CartStore`, que es puramente local.

## Build

Para hacer build de producción:

```bash
npm run build
```

Los archivos generados estarán en `dist/web-clientes/browser/`
