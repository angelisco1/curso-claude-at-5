import { existsSync } from 'node:fs'
import {
  test, expect, installKeyboardOnlyGuard, mouseWasUsed, pause, tab, saveVideo, deleteDishesByName,
  API_URL, TEST_RESTAURANT_ID
} from '../shared/fixtures'

// Vídeo y ralentización solo para este spec (criterio de aceptación CA01)
test.use({
  video: { mode: 'on', size: { width: 1280, height: 720 } },
  viewport: { width: 1280, height: 720 },
  launchOptions: { slowMo: 120 }
})

// El test es largo a propósito (pausas y slowMo para que el vídeo sea legible)
test.setTimeout(120_000)

const DISH_NAME = 'Tarta de queso accesible'

// El plato creado se borra por API antes (idempotencia) y después (no ensuciar la BBDD de desarrollo)
test.beforeEach(async ({ request, session }) => {
  await deleteDishesByName(request, session, TEST_RESTAURANT_ID, DISH_NAME)
})
test.afterEach(async ({ request, session }) => {
  await deleteDishesByName(request, session, TEST_RESTAURANT_ID, DISH_NAME)
})

test('se completa el formulario de platos solo con teclado', async ({ page, request, session }) => {
  await installKeyboardOnlyGuard(page)

  const backLink = page.getByRole('link', { name: 'Volver al listado de platos' })
  const name = page.locator('#dish-name')
  const price = page.locator('#dish-price')
  const category = page.locator('#dish-category')
  const available = page.locator('#dish-available')
  const description = page.locator('#dish-description')
  const ingredient = page.locator('#add-ingredient')
  const quantity = page.locator('#add-quantity')
  const addButton = page.getByRole('button', { name: 'Añadir ingrediente' })
  const cancel = page.getByRole('link', { name: 'Cancelar' })
  const save = page.getByRole('button', { name: 'Guardar' })

  await page.goto(`/restaurants/${TEST_RESTAURANT_ID}/dishes/new`)
  await expect(page.getByRole('heading', { level: 1, name: 'Nuevo plato' })).toBeVisible()
  await pause(page, 1500)

  // 1) Recorrido con Tab por el formulario. El shell no tiene enlace "saltar al contenido"
  //    (pendiente, ver plan), así que se tabula por la barra lateral hasta llegar a "volver".
  for (let i = 0; i < 40 && !(await backLink.evaluate(el => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab')
  }
  await expect(backLink).toBeFocused()
  await pause(page)

  const order = [name, price, category, available, description, ingredient, quantity, addButton, cancel, save]
  for (const field of order) {
    await tab(page)
    await expect(field).toBeFocused()
  }

  // Vuelta atrás con Shift+Tab y de nuevo hasta "Guardar"
  await tab(page, 2, { shift: true })
  await expect(addButton).toBeFocused()
  await tab(page, 2)
  await expect(save).toBeFocused()
  await pause(page)

  // 2) Envío con el formulario vacío: errores y foco en "Nombre"
  await page.keyboard.press('Enter')
  await expect(page.getByText('El nombre es obligatorio')).toBeVisible()
  await expect(page.getByText('El precio debe ser mayor que 0')).toBeVisible()
  await expect(name).toBeFocused()
  await expect(name).toHaveAttribute('aria-invalid', 'true')
  await pause(page, 2000)

  // 3) Dos ingredientes (type-ahead en el select + cantidad + Enter en "Añadir") y quitar uno
  const chips = page.locator('fieldset ul > li')
  const status = page.getByRole('status')

  await tab(page, 5) // Precio, Categoría, Disponible, Descripción, Ingrediente
  await expect(ingredient).toBeFocused()

  for (const [text, qty] of [['Tomate', '0.3'], ['Queso mozzarella', '0.2']]) {
    await page.keyboard.type(text, { delay: 100 })
    await pause(page, 500)
    await tab(page)
    await expect(quantity).toBeFocused()
    await page.keyboard.type(qty, { delay: 100 })
    await tab(page)
    await expect(addButton).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(ingredient).toBeFocused() // tras añadir, el foco vuelve al select
    await pause(page, 900)
  }
  await expect(chips).toHaveCount(2)
  await expect(status).toHaveText('Ingrediente Queso mozzarella (kg) añadido')

  // Quitar "Tomate": Shift+Tab hasta su botón y Enter
  await tab(page, 2, { shift: true })
  const removeTomato = page.getByRole('button', { name: 'Quitar Tomate (kg)' })
  const removeCheese = page.getByRole('button', { name: 'Quitar Queso mozzarella (kg)' })
  await expect(removeTomato).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(chips).toHaveCount(1)
  await expect(chips.first()).toContainText('Queso mozzarella')
  await expect(removeCheese).toBeFocused() // el foco pasa al chip que queda
  await expect(status).toHaveText('Ingrediente Tomate (kg) quitado')
  await pause(page, 1500)

  // 4) Rellenar el resto (volviendo hasta "Nombre" con Shift+Tab) y crear el plato
  await tab(page, 5, { shift: true }) // Descripción, Disponible, Categoría, Precio, Nombre
  await expect(name).toBeFocused()
  await page.keyboard.type(DISH_NAME, { delay: 60 })
  await tab(page)
  await page.keyboard.type('6.5', { delay: 100 })
  await tab(page)
  await page.keyboard.type('Postre', { delay: 100 })
  await tab(page)
  await page.keyboard.type('Sí', { delay: 100 })
  await tab(page)
  await page.keyboard.type('Tarta cremosa horneada', { delay: 40 })
  await pause(page, 800)
  await tab(page, 6) // Quitar, Ingrediente, Cantidad, Añadir, Cancelar, Guardar
  await expect(save).toBeFocused()
  await pause(page, 800)
  await page.keyboard.press('Enter')

  // 5) Redirección al listado y plato recién creado visible
  await expect(page).toHaveURL(`/restaurants/${TEST_RESTAURANT_ID}/dishes`)
  await expect(page.getByText(DISH_NAME)).toBeVisible()
  await pause(page, 2500)

  const dishes: Array<Record<string, unknown>> = await (
    await request.get(`${API_URL}/restaurants/${TEST_RESTAURANT_ID}/dishes`, {
      headers: { Authorization: `Bearer ${session.token}` }
    })
  ).json()
  const created = dishes.find(d => d['name'] === DISH_NAME)
  expect(created).toMatchObject({
    price: 6.5,
    category: 'postre',
    available: true,
    description: 'Tarta cremosa horneada'
  })
  expect(created!['ingredients']).toHaveLength(1)

  expect(await mouseWasUsed(page)).toBe(false)

  const video = await saveVideo(page, 'dish-form-keyboard')
  expect(existsSync(video)).toBe(true)
})
