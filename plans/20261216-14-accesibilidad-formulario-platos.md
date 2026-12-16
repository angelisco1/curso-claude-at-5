# Accesibilidad (WCAG 2.2 AA) del formulario de platos de web-admin

## 1. Metadatos

- **Plan**: `20261216-14-accesibilidad-formulario-platos`
- **Rama git**: `14-accesibilidad-formulario-platos`
- **Issue**: #14
- **Tipo**: feature (accesibilidad)
- **Fecha**: 2026-12-16
- **Estado**: implementado
- **Metodología**: TDD. Cada tarea = test (rojo) + código (verde) + refactor + **1 commit** con test y código juntos.
- **Capas afectadas**: `web-admin` (componente `dish-form`, estilos globales de la app, target de tests unitarios), raíz del monorepo (Playwright, scripts `e2e`, `.gitignore`), tests (Vitest vía `ng test` + Playwright), docs. La API y `web-shared` no se tocan.
- **Estimación total**: 15 tareas · ~186 min

## 2. Tarea

El formulario de creación/edición de platos de `web-admin` (`/restaurants/:restaurantId/dishes/new` y `/:id/edit`) debe cumplir WCAG 2.2 nivel AA. Se tiene que poder completar y enviar solo con el teclado, con un orden de tabulación lógico, foco siempre visible, etiquetas asociadas a cada campo y errores de validación anunciados y vinculados a su campo.

Como criterio de aceptación se entrega un **vídeo grabado con Playwright** que muestra el uso del formulario solo con teclado: navegación por los campos, envío con el formulario vacío para ver los errores, alta de un par de ingredientes y eliminación de uno, y finalmente rellenado completo, creación del plato y visualización del plato creado en el listado.

## 3. Contexto

Hoy el formulario (`packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.html`) es visualmente correcto pero **no es accesible**. Problemas detectados leyendo el código, mapeados a criterios WCAG 2.2:

| # | Problema actual | Criterio WCAG |
|---|---|---|
| 1 | Los botones son `<div class="btn" (click)>`: **Guardar**, **Cancelar**, **añadir ingrediente** y **quitar ingrediente** (`.chip-remove`). No reciben foco con Tab ni se activan con Enter/Espacio. | 2.1.1 Teclado, 4.1.2 Nombre, función, valor |
| 2 | No hay `<form>`: no se puede enviar con Enter desde un campo. | 2.1.1 |
| 3 | Las etiquetas son `<div class="fake-label">`, sin `<label for>`: los campos no tienen nombre accesible (solo placeholder en algunos). | 1.3.1, 3.3.2, 4.1.2 |
| 4 | El título es `<div class="fake-title">` y el subtítulo de ingredientes `<div class="fake-subtitle">`: no hay `h1` ni estructura de encabezados. | 1.3.1, 2.4.6 |
| 5 | No hay validación en cliente ni mensajes por campo. Solo existe un `<div class="alert-error">` con el error de la API, sin `role="alert"`. | 3.3.1, 3.3.3, 4.1.3 |
| 6 | `button { outline: none }` en `src/styles.css` y botones sin estilo `:focus-visible`; solo los `.form-control` tienen `box-shadow` al enfocar. | 2.4.7 Foco visible, 2.4.11 Foco no oculto |
| 7 | Enlace «volver» con solo un icono (`chevron-left`) sin nombre accesible; los iconos de Lucide no llevan `aria-hidden`. | 1.1.1, 2.4.4, 4.1.2 |
| 8 | `.chip-remove` mide ~16×16 px (icono 12 px + 2 px de padding). | 2.5.8 Tamaño del objetivo (mínimo) — 24×24 px |
| 9 | Añadir/quitar ingredientes no se anuncia ni gestiona el foco (al eliminar un chip el foco se pierde). | 4.1.3 Mensajes de estado, 2.4.3 Orden del foco |
| 10 | Contraste: `--text-muted` (`#5c6378`) sobre `--bg-card` (`#1a1e2b`) ≈ 2,8:1, por debajo de 4,5:1; se usa para los placeholders (`.form-control::placeholder`). `--text-secondary` (`#8b92a8`) da ≈ 5,4:1 y sí cumple. | 1.4.3 Contraste (mínimo) |
| 11 | El `<select>` de ingredientes no tiene etiqueta y el input de cantidad solo tiene `placeholder="Cant."`. | 1.3.1, 3.3.2 |

Otros datos relevantes del código:

- `dish-form.component.ts` usa formularios **template-driven** (`FormsModule` + `ngModel` sobre `form: CreateDishDto`), no `ReactiveFormsModule`. Se mantiene ese estilo. Los campos obligatorios según la API (`packages/api/src/services/dish.service.ts`, `buildDish`) son `name` (no vacío) y `price > 0`; `category` y `available` siempre tienen valor; `description` y `ingredients` son opcionales.
- La aplicación es **zoneless** (`provideZonelessChangeDetection()` en `app.config.ts`) y los iconos se registran con `LucideAngularModule.pick({...})` en `app.config.ts`; los tests de componente tendrán que registrar los iconos que use la plantilla.
- **`web-admin` no tiene tests configurados** (CLAUDE.md: «los frontends no tienen tests configurados»). `angular.json` no tiene target `test`, aunque `tsconfig.spec.json` ya referencia `vitest/globals` y `vitest@3.2.4` está en el `node_modules` raíz (lo usa la API). No hay `jsdom`.
- **Playwright no está instalado** como dependencia del repo (por decisión del usuario se instalará en la raíz del monorepo, D02). En la máquina existen navegadores en `~/Library/Caches/ms-playwright` (`chromium-1248`, `chromium-1255`), por lo que la versión de `@playwright/test` que se instale debe corresponder a una de esas builds o habrá que ejecutar `npx playwright install chromium`.
- El design system está **duplicado** en cada app (CLAUDE.md): los cambios de `styles.css` de esta tarea solo afectan a `web-admin`.
- Documentación leída: `CLAUDE.md` y `docs/arquitectura/arquitectura-frontend.md` (patrón Store, componentes standalone, signals, zoneless). No hay documentación previa de accesibilidad ni de tests e2e.
- Datos para el e2e tras `npm run seed`: usuario `admin@resttek.com` (contraseña = su email), restaurante `rest-1` con ingredientes `Tomate`, `Queso mozzarella`, `Aceite de oliva`, `Ajo`, `Albahaca`. Los ids de los ingredientes son UUID aleatorios en cada seed, por lo que el e2e los selecciona **por nombre**.

## 4. Alcance

### Incluido

- Plantilla, componente y estilos de `dish-form` (modos crear y editar): semántica, etiquetas, botones reales, validación en cliente con errores accesibles, gestión del foco, mensajes de estado, tamaño de objetivos y contraste del propio formulario.
- Regla global `:focus-visible` en `packages/web-admin/src/styles.css` (el foco visible es un requisito transversal y hoy `button { outline: none }` lo anula).
- Infraestructura de tests de `web-admin`: target `test` (Vitest + jsdom, vía `ng test`) y Playwright y `@axe-core/playwright` a nivel de monorepo (config en la raíz, specs en `e2e/web-admin/`, fixtures reutilizables en `e2e/shared/`), pensados para reutilizarse en el resto de apps.
- Spec de Playwright que graba el vídeo de uso solo con teclado (criterio de aceptación pedido).
- Documentación: sección de accesibilidad y de tests (unitarios y e2e de monorepo) en `docs/arquitectura/arquitectura-frontend.md` y mención en `CLAUDE.md`.

### Fuera de alcance

- Resto de pantallas de `web-admin`, y `web-empleados` / `web-clientes` (ya hay otras issues previsibles; el e2e axe solo cubre el formulario de platos).
- Enlace «saltar al contenido» y landmarks del `shell.component` (la barra lateral va antes del contenido): se anota como mejora pendiente (2.4.1 Bloques de omisión), no se toca el shell.
- Migrar el formulario a `ReactiveFormsModule`, o cambiar la API/validaciones del servidor.
- Replicar los cambios de estilo en `web-empleados` y `web-clientes`, y unificar el design system duplicado.
- Cambiar los tokens de color globales (`--text-muted`, etc.): el contraste se corrige solo dentro del formulario (D01, confirmado).
- Añadir tests e2e para las demás apps (aunque la infraestructura queda lista para ellas: solo habría que añadir `webServer`, proyecto y specs) y ejecutar el e2e en CI.
- Versionar el fichero de vídeo en el repo (se genera en `test-results/`, ver DEC05).

## 5. Lista de tareas

Ciclo de cada tarea (adaptado a `web-admin`: los tests unitarios se ejecutan con `ng test` y los e2e con Playwright desde la raíz; `npm test` de la raíz solo cubre la API):

1. **Rojo**: escribir el test y ejecutarlo para verlo fallar por el motivo esperado.
   - Unitario: `npm run test -w @resttek/web-admin -- --include <fichero.spec.ts>` (a partir de T01).
   - E2E: `npm run e2e:admin -- <fichero.spec.ts>` (a partir de T08).
2. **Verde**: escribir el código mínimo para que pase.
3. **Refactor**: limpiar respetando el `CLAUDE.md` (standalone, signals, imports con `type`, sin `;`, comillas simples) y ejecutar `npm test` (API) **y** `npm run test -w @resttek/web-admin` completos en verde; si la tarea afecta al e2e, también `npm run e2e:admin`.
4. **Commit**: un único commit con el test y el código de la tarea (Conventional Commits, mensaje propuesto abajo). No se pasa a la siguiente tarea sin commit.

Orden: infraestructura de tests → semántica HTML → botones reales → ingredientes → validación y foco → infraestructura e2e → estilos (foco, tamaño, contraste) → vídeo → docs → verificación.

- [x] **T01** · ~12 min · Configurar tests unitarios en `web-admin` (target `test` con Vitest + jsdom)
  - Test: `packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.spec.ts` (nuevo) — helper `setup()` con `TestBed` (zoneless, `provideRouter([])`, stubs de `DishStore`, `DishService` e `IngredientStore`, `ActivatedRoute` con `restaurantId`, iconos Lucide registrados). Caso inicial: «el componente se crea y renderiza el título "Nuevo plato"» (rojo porque `ng test` aún no existe).
  - Código: `packages/web-admin/angular.json` (target `test` con `@angular/build:unit-test`, `tsConfig: tsconfig.spec.json`, runner `vitest`), `packages/web-admin/package.json` (script `"test": "ng test"` y `jsdom` en `devDependencies`).
  - Commit: `test(web-admin): configura vitest con jsdom para tests de componentes`
  - Nota: no aplica TDD estricto a la configuración en sí; la verificación es que el caso inicial pase en verde. Decisión del agente: DEC02.

- [x] **T02** · ~12 min · Estructura semántica: `h1`, `<form>` con `novalidate` y `<label for>` en cada campo
  - Test: `dish-form.component.spec.ts` — (a) hay un único `h1` con «Nuevo plato» y, en modo edición, «Editar plato»; (b) existe un `<form>` con `novalidate`; (c) cada uno de los campos nombre, precio, categoría, disponible y descripción tiene un `<label for>` cuyo `id` coincide con el del control (`getByLabel`-equivalente); (d) ya no quedan elementos `.fake-label`, `.fake-title` ni `.fake-subtitle`.
  - Código: `dish-form.component.html` — sustituir `fake-title` por `<h1>`, `fake-label` por `<label for>`, `fake-subtitle` por `<h2>`; envolver todo en `<form (ngSubmit)="onSubmit()" novalidate>`; añadir `id` a los controles; `.ts` sin cambios de lógica. `dish-form.component.css`: renombrar las clases `fake-*` a estilos de `h1`, `label` y `h2` manteniendo el aspecto visual (22 px, 13 px/500, 14 px/600). Convención CLAUDE.md: el estilo `.form-group label` ya existe en `styles.css`.
  - Commit: `feat(web-admin): usa h1, form y label asociados en el formulario de platos`

- [x] **T03** · ~15 min · Botones y enlaces reales (Guardar, Cancelar, volver) con nombre accesible
  - Test: `dish-form.component.spec.ts` — (a) «Guardar» es `<button type="submit">`; (b) «Cancelar» es `<a>` con `href` a `listUrl` (navega, por tanto es enlace, no botón); (c) el enlace de volver tiene `aria-label="Volver al listado de platos"`; (d) todos los `lucide-icon` del formulario tienen `aria-hidden="true"`; (e) pulsar Enter dentro del campo «Nombre» dispara `onSubmit` (se espía el método).
  - Código: `dish-form.component.html` — `<button type="submit" class="btn btn-primary">`, `<a class="btn btn-secondary" [routerLink]="listUrl">Cancelar</a>`, `aria-label` en el enlace de volver, `aria-hidden="true"` en los `<lucide-icon>`. `[attr.aria-disabled]`/`aria-busy` mientras `loading()` en lugar de `disabled` (ver DEC03). Texto «Guardando…» dentro del botón.
  - Commit: `feat(web-admin): usa botones y enlaces reales en el formulario de platos`

- [x] **T04** · ~15 min · Sección de ingredientes accesible: grupo, etiquetas, botón «Añadir» y lista de elementos
  - Test: `dish-form.component.spec.ts` — (a) la sección es un `<fieldset>` con `<legend>` «Ingredientes del plato» (el `h2` pasa a ser la leyenda o se mantiene dentro; se decide al implementar sin perder la estructura); (b) el `select` tiene `<label>` «Ingrediente» y el input numérico `<label>` «Cantidad» con `min` mayor que 0 y `step` coherente; (c) el botón de añadir es `<button type="button">` con nombre accesible «Añadir ingrediente»; (d) los ingredientes añadidos se renderizan como `<ul>/<li>`; (e) añadir sin seleccionar ingrediente muestra un mensaje de error asociado al select (`aria-invalid="true"` + `aria-describedby`), y con cantidad ≤ 0 un mensaje asociado a cantidad.
  - Código: `dish-form.component.html` y `.ts` — `fieldset/legend`, `label`s, `button type="button"` (para que no envíe el formulario), `signal` de errores de la fila de añadir (`addError`), `aria-describedby`; `addIngredient()` valida y fija el error en lugar de hacer `return` silencioso. Convención CLAUDE.md: el estado local del componente nuevo usa `signal`, como `loading`/`error`.
  - Commit: `feat(web-admin): hace accesible la sección de ingredientes del plato`

- [x] **T05** · ~12 min · Eliminar ingrediente con botón real, nombre accesible, gestión de foco y anuncio
  - Test: `dish-form.component.spec.ts` — (a) cada chip tiene `<button type="button" aria-label="Quitar Tomate (kg)">`; (b) pulsar el botón (click programático, equivalente a Enter/Espacio sobre un `<button>`) elimina el ingrediente; (c) tras eliminar, el foco pasa al botón de quitar del siguiente chip, o al anterior si era el último, o al `select` de ingrediente si ya no quedan; (d) existe una región `role="status"` (`aria-live="polite"`) cuyo texto pasa a «Ingrediente Tomate (kg) añadido» / «Ingrediente Tomate (kg) quitado» tras cada operación.
  - Código: `dish-form.component.html` y `.ts` — `@for` con `<button class="chip-remove">`, `viewChildren` + `afterNextRender`/`queueMicrotask` para mover el foco tras el cambio de la lista, `statusMessage = signal('')` y región `<div class="sr-only" role="status">`; clase `.sr-only` en `dish-form.component.css`. Tras añadir, el foco vuelve al `select` de ingrediente.
  - Commit: `feat(web-admin): anuncia y gestiona el foco al añadir y quitar ingredientes`

- [x] **T06** · ~15 min · Validación en cliente con errores por campo (nombre y precio)
  - Test: `dish-form.component.spec.ts` — (a) enviar con nombre vacío y precio 0 **no** llama a `store.create`; (b) aparecen dos mensajes visibles: «El nombre es obligatorio» y «El precio debe ser mayor que 0»; (c) cada campo inválido tiene `aria-invalid="true"` y `aria-describedby` apuntando al `id` de su mensaje; (d) los campos obligatorios llevan `required` + `aria-required="true"` y su etiqueta muestra «(obligatorio)» (no solo un asterisco/color: 1.4.1); (e) al corregir el campo desaparece su mensaje y `aria-invalid` pasa a `false`; (f) un precio válido y nombre con espacios en blanco: «   » sigue siendo inválido (misma regla que la API, `name.trim()`).
  - Código: `dish-form.component.ts` — método `validate()` que devuelve `{ name?: string, price?: string }` a partir de `form` (que es un objeto mutable, no un signal) y `fieldErrors = signal<...>({})` donde se guarda el resultado; se revalida en `(ngModelChange)` de cada campo; `onSubmit()` valida antes de llamar al store. `.html`: mensajes con `id` (`name-error`, `price-error`) y `class="field-error"`; `.css`: `.field-error` (color con contraste ≥ 4,5:1, con icono/texto, no solo color). Los mensajes de texto son los de la API para el mismo caso (`DishNameRequiredError`, `InvalidPriceError`) en espíritu, no literal.
  - Commit: `feat(web-admin): valida nombre y precio con errores accesibles por campo`

- [x] **T07** · ~12 min · Foco al primer campo inválido, resumen de errores de la API con `role="alert"` y estado de carga
  - Test: `dish-form.component.spec.ts` — (a) tras enviar vacío, el foco está en el campo «Nombre» (primer inválido); si solo el precio es inválido, en «Precio»; (b) cuando `store.create` rechaza con `{ error: { message: 'Precio inválido' } }` aparece un elemento `role="alert"` con ese texto (hoy es un `div` sin rol); (c) mientras guarda, el botón tiene `aria-busy="true"`/`aria-disabled="true"` y un segundo submit no vuelve a llamar al store; (d) en modo edición, mientras se carga el plato el contenedor del formulario tiene `aria-busy="true"` y, si falla la carga, el error «No se pudo cargar el plato.» también es `role="alert"`.
  - Código: `dish-form.component.ts` — tras `validate()` fallido se hace `focus()` al primer control inválido (`ElementRef`/`viewChild` o `document.getElementById`); `onSubmit()` ignora la llamada si `loading()`. `.html`: `<div class="alert-error" role="alert">`, `aria-busy`.
  - Commit: `feat(web-admin): enfoca el primer error y anuncia los errores del formulario de platos`

- [x] **T08** · ~15 min · Instalar y configurar Playwright a nivel de monorepo (con `webServer`, login reutilizable y scripts `e2e`)
  - Test: `e2e/web-admin/dish-form.smoke.spec.ts` (nuevo) — abre `/login`, inicia sesión con `admin@resttek.com`, navega a `/restaurants/rest-1/dishes/new` y comprueba que el `h1` «Nuevo plato» es visible (rojo: no existe configuración de Playwright ni el comando `e2e`).
  - Código: `package.json` de la raíz (devDependencies `@playwright/test`, `@axe-core/playwright`; scripts `"e2e": "playwright test"` y `"e2e:admin": "playwright test --project=web-admin"`), `playwright.config.ts` en la raíz (nuevo: `testDir: 'e2e'`, un proyecto por app —ahora solo `web-admin`, con `testMatch: 'web-admin/**/*.spec.ts'` y `use.baseURL: 'http://localhost:4200'`; para añadir otra app basta con otro proyecto y su `webServer`—, `webServer` con dos entradas —API en :3000 y `npm run start -w @resttek/web-admin` en :4200— con `reuseExistingServer: true`, `globalSetup` que lanza `npm run seed`), `e2e/shared/fixtures.ts` (nuevo, reutilizable por cualquier app: helper de login por API y `storageState`; helper para borrar por API un recurso de prueba antes de cada ejecución), entrada `test-results/` y `playwright-report/` en `.gitignore` (el repo no tiene uno en la raíz: se crea).
  - Commit: `chore: configura playwright y axe a nivel de monorepo para tests e2e`
  - Nota: si `@playwright/test` no coincide con los navegadores de `~/Library/Caches/ms-playwright`, ejecutar `npx playwright install chromium` (D02, respondida: instalación en la raíz). Esta tarea no tiene test unitario posible: la verificación es el smoke e2e en verde.

- [x] **T09** · ~12 min · Foco siempre visible y objetivos táctiles ≥ 24×24 px (WCAG 2.4.7, 2.4.11, 2.5.8)
  - Test: `e2e/web-admin/dish-form.focus.spec.ts` (nuevo) — recorre con `Tab` todos los elementos enfocables del formulario (enlace volver, campos, botones, Cancelar, Guardar) y, para cada uno: (a) `getComputedStyle` tiene `outline-style` distinto de `none` o un `box-shadow` visible (indicador de foco con contraste ≥ 3:1 frente al fondo); (b) el elemento no queda tapado por otro (`document.elementFromPoint` en su centro devuelve él mismo o un hijo) tras hacer scroll; (c) los botones/enlaces miden al menos 24×24 px (`boundingBox`). Rojo: `button { outline: none }` y `.chip-remove` ≈ 16 px.
  - Código: `packages/web-admin/src/styles.css` — quitar `outline: none` de `button` y añadir `:focus-visible { outline: 2px solid var(--green-light); outline-offset: 2px }` (y `.btn:focus-visible`, `a:focus-visible`); `dish-form.component.css` — `.chip-remove`/botón añadir con `min-width`/`min-height: 24px` (se recomienda 32 px) y `scroll-margin` para que el foco no quede bajo cabeceras fijas.
  - Commit: `feat(web-admin): añade foco visible y objetivos de 24px en el formulario de platos`

- [x] **T10** · ~12 min · Auditoría automática axe (WCAG 2 A/AA y 2.2) con corrección de contraste
  - Test: `e2e/web-admin/dish-form.axe.spec.ts` (nuevo) — con `@axe-core/playwright` y las etiquetas `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, escanea (a) `/restaurants/rest-1/dishes/new`, (b) el mismo formulario con los errores de validación visibles y (c) `/restaurants/rest-1/dishes/<id>/edit` de un plato del seed; en los tres casos `violations` debe ser `[]`. Rojo esperado por contraste de placeholders (`--text-muted` ≈ 2,8:1) y, posiblemente, del texto de error.
  - Código: `dish-form.component.css` — `.form-control::placeholder` y textos de ayuda del formulario pasan a `var(--text-secondary)` (≈ 5,4:1); colores de `.field-error` y `.alert-error` ajustados si axe los marca (los tokens globales no se tocan, D01). Si axe detecta violaciones fuera del formulario (barra lateral del `shell`), se excluyen con `.exclude('.sidebar')` y se anotan como pendientes en el plan/PR, no se arreglan aquí.
  - Commit: `feat(web-admin): corrige el contraste del formulario de platos y añade auditoría axe`

- [x] **T11** · ~15 min · Vídeo (1/2): navegación por los campos y envío vacío con errores, solo con teclado
  - Test: `e2e/web-admin/dish-form.keyboard.spec.ts` (nuevo) — test único `«se completa el formulario de platos solo con teclado»` (se completa en T12). En esta tarea cubre la primera mitad: contexto con `recordVideo` (1280×720) y `storageState`; `addInitScript` que marca `window.__mouseUsed = true` ante cualquier `pointerdown`/`mousedown`; `goto` al formulario y, **solo con `page.keyboard`**, recorre con `Tab` todos los campos en el orden lógico de CA03 (volver → Nombre → Precio → Categoría → Disponible → Descripción → Ingrediente → Cantidad → Añadir → Cancelar → Guardar; no hay chips todavía), con `waitForTimeout` breve entre pasos para que se vea el foco; vuelve atrás con `Shift+Tab` un par de pasos; con el foco en «Guardar» pulsa `Enter` y comprueba que aparecen «El nombre es obligatorio» y «El precio debe ser mayor que 0» y que el foco está en «Nombre». Se aserta `__mouseUsed === false`.
  - Código: el propio spec con `test.use({ video: { mode: 'on', size: { width: 1280, height: 720 } }, viewport: { width: 1280, height: 720 }, launchOptions: { slowMo: ... } })` (el vídeo y la ralentización solo se aplican a este spec, no al proyecto `web-admin` entero) y `e2e/shared/fixtures.ts` (helpers `tab(page, n)`, `pause(page)`, guarda `__mouseUsed`, y overlay opcional que muestra la tecla pulsada para que se vea en el vídeo). Sin cambios en la app: es un test de regresión de lo hecho en T02-T10 (rojo si se rompe alguna de ellas).
  - Commit: `test(web-admin): graba navegación por teclado y errores de validación del formulario de platos`

- [x] **T12** · ~15 min · Vídeo (2/2): añadir dos ingredientes, quitar uno, rellenar todo, crear el plato y verlo en el listado
  - Test: `dish-form.keyboard.spec.ts` — continúa el test de T11, siempre con teclado: (a) con foco en el `select` de ingrediente teclea «Tomate» (type-ahead), `Tab`, cantidad `0.3`, `Tab`, `Enter` en «Añadir ingrediente» → aparece el chip y el foco vuelve al `select`; repite con «Queso mozzarella» y `0.2`; (b) `Shift+Tab` hasta el botón «Quitar Tomate (kg)» y `Enter`: queda solo «Queso mozzarella», el foco pasa al botón del chip restante y la región `role="status"` dice «Ingrediente Tomate (kg) quitado»; (c) rellena Nombre «Tarta de queso accesible», Precio `6.5`, Categoría `Postre` (type-ahead), Disponible `Sí`, Descripción «Tarta cremosa horneada» y envía con `Enter` sobre «Guardar»; (d) comprueba la redirección a `/restaurants/rest-1/dishes` y que la fila «Tarta de queso accesible» es visible; mantiene 2 s la pantalla final para que se vea el plato creado. Antes de empezar se elimina por API cualquier plato con ese nombre (idempotencia). Se aserta otra vez `__mouseUsed === false` y que el vídeo existe (`page.video().path()`).
  - Código: sin cambios en la app salvo lo que el test destape (si un `Enter` en un `<select>` o el type-ahead de Chromium se comporta distinto, se ajusta la plantilla, no el test). `e2e/shared/fixtures.ts`: al cerrar el contexto, copia el vídeo a `test-results/videos/dish-form-keyboard.webm` con nombre estable.
  - Commit: `test(web-admin): graba el alta de un plato solo con teclado con playwright`

- [x] **T13** · ~8 min · Documentación: accesibilidad y tests de `web-admin`
  - Test: no aplica (documentación). Verificación manual: los comandos documentados se ejecutan tal cual y los enlaces a ficheros existen.
  - Código: `docs/arquitectura/arquitectura-frontend.md` (nueva sección «Accesibilidad y tests»: reglas del formulario de platos —labels, botones reales, errores con `aria-describedby`, foco visible—, `ng test` con Vitest/jsdom, e2e con Playwright a nivel de monorepo y cómo añadir otra app al `playwright.config.ts`, cómo ver el vídeo), `CLAUDE.md` (corregir la línea «los frontends no tienen tests configurados» → `web-admin` tiene tests de componente; hay e2e en la raíz con Playwright; comandos `npm run test -w @resttek/web-admin` y `npm run e2e:admin`; aviso de que `npm test` raíz sigue cubriendo solo la API).
  - Commit: `docs(web-admin): documenta los tests y las pautas de accesibilidad del frontend`

- [x] **T14** · ~8 min · Verificación final
  - Ejecutar `npm test` (API) y `npm run test -w @resttek/web-admin` completos en verde, `npm run build -w @resttek/web-admin` sin errores, `npm run e2e:admin` en verde (con el seed cargado) y comprobar que existe `test-results/videos/dish-form-keyboard.webm` y que se reproduce completo. Comprobar en `git log` que hay un commit por tarea (T01-T13) y que cada commit de código lleva su test.

- [x] **T15** · ~8 min · Edición por teclado (CA10) · *añadida durante la implementación*
  - Test: `dish-form.component.spec.ts` (modo edición: título, valores cargados con su etiqueta y `store.update` con el id) y `e2e/web-admin/dish-form.edit.spec.ts` (nuevo: crea un plato por API, lo edita solo con teclado con Enter en un campo y comprueba redirección, listado y API). Ningún test cubría el envío por teclado en edición.
  - Código: sin cambios en la app (test de regresión del comportamiento de T02-T07).
  - Commit: `test(web-admin): cubre la edición de platos por teclado (CA10)`

## 6. Criterios de aceptación

- [x] **CA01** · **Vídeo de teclado**: existe `test-results/videos/dish-form-keyboard.webm`, generado por `npm run e2e:admin -- dish-form.keyboard.spec.ts`, y en él se ve, en este orden y sin ningún uso del ratón: (1) el recorrido con Tab (y Shift+Tab) por todos los campos con foco visible; (2) el envío con el formulario vacío mostrando los errores de nombre y precio y el foco en «Nombre»; (3) el alta de dos ingredientes y la eliminación de uno; (4) el rellenado de todos los campos, la creación del plato y el plato recién creado en el listado.
- [x] **CA02** · El spec de teclado aserta `window.__mouseUsed === false` al terminar (ningún `pointerdown`/`mousedown` durante la prueba) y no usa `click()`, `fill()` ni `selectOption()` sobre el formulario: solo `page.keyboard`.
- [x] **CA03** · Dado el formulario de platos, cuando se navega con Tab, entonces el orden es: volver → Nombre → Precio → Categoría → Disponible → Descripción → botones «Quitar …» de los chips (si los hay) → Ingrediente → Cantidad → Añadir ingrediente → Cancelar → Guardar, y todos los elementos enfocables muestran un indicador de foco visible, no tapado por otro elemento.
- [x] **CA04** · Dado el formulario vacío, cuando se pulsa Enter en «Guardar» o en un campo, entonces no se llama a la API, se muestran «El nombre es obligatorio» y «El precio debe ser mayor que 0» junto a sus campos (`aria-invalid="true"` y `aria-describedby` al mensaje) y el foco se mueve al primer campo inválido.
- [x] **CA05** · Todos los controles tienen nombre accesible mediante `<label for>`; los botones de la página son `<button>` (acciones) o `<a>` (navegación), incluidos Añadir, Quitar y Guardar; los iconos son `aria-hidden`; no quedan `div` con `(click)` en `dish-form.component.html`.
- [x] **CA06** · Al añadir o quitar un ingrediente, una región `role="status"` anuncia el cambio, y tras quitarlo el foco pasa al elemento adecuado (siguiente chip, anterior, o el select de ingrediente), nunca se pierde en `body`.
- [x] **CA07** · Los errores devueltos por la API se muestran en un elemento `role="alert"`.
- [x] **CA08** · `@axe-core/playwright` con etiquetas `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` y `wcag22aa` no devuelve violaciones en `/restaurants/rest-1/dishes/new` (vacío y con errores) ni en `/restaurants/rest-1/dishes/<id>/edit` (excluyendo la barra lateral si procede, anotado como pendiente).
- [x] **CA09** · Los botones y enlaces del formulario miden al menos 24×24 px (2.5.8) y los textos, placeholders y mensajes de error cumplen contraste ≥ 4,5:1.
- [x] **CA10** · El modo edición (`/restaurants/:id/dishes/:dishId/edit`) conserva todo lo anterior: título «Editar plato», campos cargados con su etiqueta y el envío por teclado actualiza el plato.
- [x] **CA11** · `npm test` (API) y `npm run test -w @resttek/web-admin` terminan en verde, con tests nuevos que cubren el cambio; `npm run build -w @resttek/web-admin` compila sin errores.
- [x] **CA12** · El historial de la rama tiene un commit por tarea (T01-T13), y cada commit de código incluye su test.

## 7. Dudas y decisiones

### 7.1 Dudas para el usuario

- **D01** · ¿Se pueden corregir los **tokens globales** de contraste de `web-admin` (`--text-muted` ≈ 2,8:1 sobre las tarjetas) o limitamos el arreglo al formulario?
  - Propuesta por defecto: limitar el arreglo al formulario (usar `--text-secondary` en placeholders y ayudas dentro de `dish-form`). Evita efectos visuales en el resto del panel y no obliga a replicar en `web-empleados`/`web-clientes` (design system duplicado). Si se prefiere cambiar el token, T10 pasa a editar `src/styles.css` y se abre issue para replicar en las otras dos apps.
  - Respuesta: hacerlo solo para el formulario (se aplica la propuesta por defecto).

- **D02** · Playwright no está instalado en el repo. ¿Se puede añadir `@playwright/test` y `@axe-core/playwright` como `devDependencies` de `packages/web-admin` y, si hace falta, descargar Chromium (`npx playwright install chromium`)?
  - Propuesta por defecto: sí. Se instalan en `web-admin` (no en la raíz, para no afectar a la API) y se reutiliza Chromium ya presente en `~/Library/Caches/ms-playwright` si la versión coincide.
  - Respuesta: instalar a nivel global del monorepo (raíz) para poder reutilizarlo en el resto de apps. El plan se ha ajustado: dependencias, `playwright.config.ts`, scripts `e2e`/`e2e:admin`, `.gitignore` y fixtures compartidas viven en la raíz; los specs en `e2e/web-admin/`.

- **D03** · ¿Dónde debe quedar el vídeo para revisarlo?
  - Propuesta por defecto: se genera en `test-results/videos/dish-form-keyboard.webm` (ignorado por git) y se adjunta al PR. Alternativa: versionarlo en `docs/accesibilidad/`.
  - Respuesta: de acuerdo con la propuesta por defecto (no se versiona; se adjunta al PR).

- **D04** · ¿Se quiere ampliar luego la auditoría axe al resto de pantallas de `web-admin` (barra lateral, listados)?
  - Propuesta por defecto: no en esta issue; se anotan como pendientes las violaciones fuera del formulario (p. ej. falta de enlace «saltar al contenido», 2.4.1) y se abre issue aparte.
  - Respuesta: de momento no (se aplica la propuesta por defecto).

### 7.2 Decisiones tomadas por el agente

| Id | Decisión | Motivo | Alternativa descartada |
|----|----------|--------|------------------------|
| DEC01 | Número de issue **14**, dado por el usuario en la conversación; rama `14-accesibilidad-formulario-platos`. | Lo indicó el usuario. | — |
| DEC02 | Montar tests unitarios de `web-admin` con el builder `@angular/build:unit-test` (Vitest + `jsdom`) en vez de Jest/Karma. | `vitest@3.2.4` ya está en el repo (API) y `tsconfig.spec.json` ya referencia `vitest/globals`; Angular 21 lo soporta de serie. | Karma/Jasmine (obsoleto en Angular 21); tests de componente solo con Playwright (más lentos y sin ciclo rojo-verde rápido). |
| DEC03 | Durante el guardado usar `aria-disabled`/`aria-busy` en el botón en lugar del atributo `disabled`. | Un botón `disabled` sale del orden de tabulación y pierde el foco, rompiendo el flujo de teclado. | `disabled` (como hace `web-shared` en el login). |
| DEC04 | Validación en cliente propia (`validate()` + signals), sin migrar a `ReactiveFormsModule`. | Respeta el estilo template-driven del componente y limita el alcance; las reglas replican las de la API (`name.trim()`, `price > 0`). | Reactive Forms con `Validators` (más cambios y fuera del alcance). |
| DEC05 | El vídeo no se versiona; se genera en `test-results/` y se adjunta al PR (ver D03). | Los `.webm` son binarios que cambian en cada ejecución. | Commitear el vídeo en el repo. |
| DEC06 | El spec de teclado usa `type-ahead` (`page.keyboard.type`) para elegir opciones de `<select>` y asume Chromium. | Es la forma estándar de operar un `select` solo con teclado y es estable en Chromium; `selectOption()` no es teclado. | `ArrowDown`/`ArrowUp` (en macOS Chrome puede abrir el desplegable nativo); un `combobox` personalizado (fuera de alcance). |
| DEC07 | Detección de uso de ratón con un listener `pointerdown`/`mousedown` inyectado vía `addInitScript`. | Permite que el propio test pruebe «solo teclado» (CA02) sin confiar en revisar a ojo el vídeo. | Revisar manualmente el vídeo. |
| DEC08 | El enlace «saltar al contenido» y los landmarks del `shell` quedan fuera. | El `shell` es compartido por todo `web-admin`; cambiarlo excede «formulario de platos». | Añadirlo en esta issue. |
| DEC09 | `Cancelar` y volver son `<a>` (navegación) y `Añadir`, `Quitar` y `Guardar` son `<button>` (acciones). | Semántica correcta: enlaces navegan, botones ejecutan acciones. | Convertirlo todo en `<button>` con `router.navigate`. |
| DEC10 | Se crea un `.gitignore` en la raíz (no existe) con `test-results/` y `playwright-report/`. | Evitar versionar artefactos de Playwright, que ahora se generan en la raíz. | Ignorarlos desde un `.gitignore` de paquete. |
| DEC12 | Estructura e2e a nivel de monorepo: `playwright.config.ts` en la raíz con un proyecto por app, specs en `e2e/<app>/` y utilidades en `e2e/shared/`. Los scripts son `e2e` (todo) y `e2e:admin`. | Respuesta a D02: reutilizable por `web-empleados` y `web-clientes`. | Un `playwright.config.ts` por paquete. |
| DEC11 | Las tareas T01, T08 y T13 no tienen test unitario previo; llevan verificación manual o smoke en `Test:`. | Son configuración/documentación (regla de la plantilla). | Forzar un test artificial. |
| DEC13 | El `globalSetup` de Playwright solo lanza `npm run seed` si el login del admin falla o el restaurante `rest-1` no tiene ingredientes (añadida durante la implementación). | El seed no es idempotente con ingredientes/platos (UUID aleatorios con `INSERT OR IGNORE`): relanzarlo en cada ejecución duplicaría `Tomate`, etc. y rompería la selección por nombre. | Ejecutar `npm run seed` siempre (como decía T08). |
| DEC14 | El repo ya no necesita instalar `vitest@4` para `ng test`: el builder funciona con el `vitest@3.2.4` hoisteado; solo se añade `jsdom`. Se descargó Chromium 1259 (`npx playwright install chromium`) porque `@playwright/test@1.66` no coincide con las builds de la caché. | Menos dependencias duplicadas (T01, T08). | Instalar `vitest@4` en `web-admin`. |
| DEC15 | En T10 se añadieron al spec axe un escaneo con error de la API y una comprobación aparte del contraste de placeholders; el `.sidebar` se excluye y queda **pendiente** (botón `.btn-logout` sin nombre accesible, contraste de `.nav-section-label`, `.nav-add`, `.user-role`, y enlace «saltar al contenido»). | Axe no evalúa placeholders y el `.alert-error` solo aparece con error de API; el sidebar es del `shell`, fuera de alcance (DEC08). | Confiar solo en los tres escaneos del plan. |
