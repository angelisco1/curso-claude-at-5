import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { test, expect, API_URL, TEST_RESTAURANT_ID } from '../shared/fixtures'

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/**
 * Pendiente (fuera de esta issue, ver plan): la barra lateral del shell tiene un botón sin
 * nombre accesible (.btn-logout), contraste insuficiente y no hay enlace "saltar al contenido".
 */
const OUT_OF_SCOPE = '.sidebar'

async function scan(page: Page) {
  // axe mide el contraste con la opacidad parcial de la animación fade-in: esperar a que termine
  await page.waitForFunction(() => document.getAnimations().length === 0)
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).exclude(OUT_OF_SCOPE).analyze()
  return results.violations.map(v => ({
    id: v.id,
    impact: v.impact,
    nodes: v.nodes.map(n => n.target.join(' '))
  }))
}

test.describe('auditoría axe del formulario de platos', () => {
  test('formulario de nuevo plato vacío', async ({ page }) => {
    await page.goto(`/restaurants/${TEST_RESTAURANT_ID}/dishes/new`)
    await expect(page.getByRole('heading', { level: 1, name: 'Nuevo plato' })).toBeVisible()

    expect(await scan(page)).toEqual([])
  })

  test('formulario con los errores de validación visibles', async ({ page }) => {
    await page.goto(`/restaurants/${TEST_RESTAURANT_ID}/dishes/new`)
    await page.getByRole('button', { name: 'Guardar' }).click()
    await page.getByRole('button', { name: 'Añadir ingrediente' }).click()
    await expect(page.getByText('El nombre es obligatorio')).toBeVisible()
    await expect(page.getByText('Selecciona un ingrediente')).toBeVisible()

    expect(await scan(page)).toEqual([])
  })

  test('formulario con el error devuelto por la API', async ({ page }) => {
    await page.route('**/api/v1/restaurants/*/dishes', route =>
      route.request().method() === 'POST'
        ? route.fulfill({ status: 400, json: { message: 'Precio inválido' } })
        : route.fallback()
    )
    await page.goto(`/restaurants/${TEST_RESTAURANT_ID}/dishes/new`)
    await page.getByLabel('Nombre del plato').fill('Plato de prueba')
    await page.getByLabel('Precio').fill('5')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByRole('alert')).toHaveText('Precio inválido')

    expect(await scan(page)).toEqual([])
  })

  test('formulario de edición de un plato del seed', async ({ page, request, session }) => {
    const headers = { Authorization: `Bearer ${session.token}` }
    const dishes: Array<{ id: string, name: string }> =
      await (await request.get(`${API_URL}/restaurants/${TEST_RESTAURANT_ID}/dishes`, { headers })).json()
    const dish = dishes.find(d => d.name === 'Pizza Margarita')!

    await page.goto(`/restaurants/${TEST_RESTAURANT_ID}/dishes/${dish.id}/edit`)
    await expect(page.getByLabel('Nombre del plato')).toHaveValue('Pizza Margarita')

    expect(await scan(page)).toEqual([])
  })

  // axe no evalúa el contraste de los placeholders: se comprueba aparte (WCAG 1.4.3, >= 4,5:1)
  test('los placeholders tienen contraste de al menos 4,5:1', async ({ page }) => {
    await page.goto(`/restaurants/${TEST_RESTAURANT_ID}/dishes/new`)
    await expect(page.getByRole('heading', { level: 1, name: 'Nuevo plato' })).toBeVisible()

    const ratios = await page.evaluate(() => {
      const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
      const lum = ([r, g, b]: number[]) => {
        const f = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
      }
      return Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[placeholder]')).map(el => {
        const l1 = lum(rgb(getComputedStyle(el, '::placeholder').color))
        const l2 = lum(rgb(getComputedStyle(el).backgroundColor))
        return { id: el.id, ratio: (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05) }
      })
    })

    expect(ratios.length).toBeGreaterThan(0)
    for (const { id, ratio } of ratios) {
      expect.soft(ratio, `placeholder de #${id}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})
