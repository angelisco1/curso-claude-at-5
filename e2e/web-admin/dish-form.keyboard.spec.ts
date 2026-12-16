import { existsSync } from 'node:fs'
import {
  test, expect, installKeyboardOnlyGuard, mouseWasUsed, pause, tab, saveVideo, TEST_RESTAURANT_ID
} from '../shared/fixtures'

// Vídeo y ralentización solo para este spec (criterio de aceptación CA01)
test.use({
  video: { mode: 'on', size: { width: 1280, height: 720 } },
  viewport: { width: 1280, height: 720 },
  launchOptions: { slowMo: 120 }
})

test('se completa el formulario de platos solo con teclado', async ({ page }) => {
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

  expect(await mouseWasUsed(page)).toBe(false)

  const video = await saveVideo(page, 'dish-form-keyboard')
  expect(existsSync(video)).toBe(true)
})
