import {
  test, expect, installKeyboardOnlyGuard, mouseWasUsed, deleteDishesByName, API_URL, TEST_RESTAURANT_ID
} from '../shared/fixtures'

const ORIGINAL_NAME = 'Plato de edición con teclado'
const UPDATED_NAME = 'Plato de edición con teclado (actualizado)'

async function cleanUp(request: Parameters<typeof deleteDishesByName>[0], session: Parameters<typeof deleteDishesByName>[1]) {
  await deleteDishesByName(request, session, TEST_RESTAURANT_ID, ORIGINAL_NAME)
  await deleteDishesByName(request, session, TEST_RESTAURANT_ID, UPDATED_NAME)
}

test.beforeEach(async ({ request, session }) => cleanUp(request, session))
test.afterEach(async ({ request, session }) => cleanUp(request, session))

// CA10: el modo edición conserva etiquetas, título y envío por teclado
test('se edita un plato existente solo con teclado', async ({ page, request, session }) => {
  const headers = { Authorization: `Bearer ${session.token}` }
  const created = await request.post(`${API_URL}/restaurants/${TEST_RESTAURANT_ID}/dishes`, {
    headers,
    data: { name: ORIGINAL_NAME, description: null, price: 4, category: 'entrante', available: true, ingredients: [] }
  })
  expect(created.ok()).toBe(true)
  const { id } = await created.json()

  await installKeyboardOnlyGuard(page)
  await page.goto(`/restaurants/${TEST_RESTAURANT_ID}/dishes/${id}/edit`)

  await expect(page.getByRole('heading', { level: 1, name: 'Editar plato' })).toBeVisible()
  const name = page.locator('#dish-name')
  await expect(name).toHaveValue(ORIGINAL_NAME)

  // Foco en el enlace de volver (el shell no tiene "saltar al contenido") y Tab hasta "Nombre"
  await page.getByRole('link', { name: 'Volver al listado de platos' }).focus()
  await page.keyboard.press('Tab')
  await expect(name).toBeFocused()

  // Al tabular, el contenido del campo queda seleccionado: lo que se teclea lo sustituye
  await page.keyboard.type(UPDATED_NAME)
  await page.keyboard.press('Enter') // Enter en un campo envía el formulario

  await expect(page).toHaveURL(`/restaurants/${TEST_RESTAURANT_ID}/dishes`)
  await expect(page.getByText(UPDATED_NAME)).toBeVisible()

  const dishes: Array<{ id: string, name: string }> = await (
    await request.get(`${API_URL}/restaurants/${TEST_RESTAURANT_ID}/dishes`, { headers })
  ).json()
  expect(dishes.find(d => d.id === id)?.name).toBe(UPDATED_NAME)
  expect(await mouseWasUsed(page)).toBe(false)
})
