import { test, expect, API_URL, TEST_RESTAURANT_ID } from '../shared/fixtures'

interface FocusStop {
  name: string
  hasIndicator: boolean
  indicatorContrast: number | null
  unobscured: boolean
  width: number
  height: number
  interactive: boolean
}

/** Lee del elemento enfocado todo lo necesario para WCAG 2.4.7, 2.4.11 y 2.5.8. */
function inspectFocused(): FocusStop {
  const el = document.activeElement as HTMLElement
  const style = getComputedStyle(el)

  const parse = (color: string): [number, number, number, number] => {
    const m = color.match(/rgba?\(([^)]+)\)/)
    const [r, g, b, a = 1] = (m ? m[1] : '0,0,0,0').split(/[ ,/]+/).filter(Boolean).map(Number)
    return [r, g, b, a]
  }
  const luminance = ([r, g, b]: number[]) => {
    const f = (c: number) => {
      const s = c / 255
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const backgroundOf = (node: HTMLElement | null) => {
    for (let n = node; n; n = n.parentElement) {
      const bg = parse(getComputedStyle(n).backgroundColor)
      if (bg[3] > 0) return bg
    }
    return [255, 255, 255, 1]
  }

  const hasOutline = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
  const hasShadow = style.boxShadow !== 'none'

  let indicatorContrast: number | null = null
  if (hasOutline) {
    const l1 = luminance(parse(style.outlineColor))
    // el outline se dibuja fuera del elemento: se compara con el fondo que lo rodea
    const l2 = luminance(backgroundOf(el.parentElement))
    indicatorContrast = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
  }

  el.scrollIntoView({ block: 'nearest' })
  const rect = el.getBoundingClientRect()
  const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)

  return {
    name: el.getAttribute('aria-label') || el.id || (el.textContent ?? '').trim(),
    hasIndicator: hasOutline || hasShadow,
    indicatorContrast,
    unobscured: !!top && (top === el || el.contains(top)),
    width: rect.width,
    height: rect.height,
    interactive: el.tagName === 'BUTTON' || el.tagName === 'A'
  }
}

test('el foco es visible, no queda tapado y los objetivos miden al menos 24x24', async ({ page, request, session }) => {
  const headers = { Authorization: `Bearer ${session.token}` }
  const dishes: Array<{ id: string, name: string }> =
    await (await request.get(`${API_URL}/restaurants/${TEST_RESTAURANT_ID}/dishes`, { headers })).json()
  const dish = dishes.find(d => d.name === 'Pizza Margarita')!

  await page.goto(`/restaurants/${TEST_RESTAURANT_ID}/dishes/${dish.id}/edit`)
  await expect(page.getByLabel('Nombre del plato')).toHaveValue('Pizza Margarita')

  await page.getByRole('link', { name: 'Volver al listado de platos' }).focus()

  const stops: FocusStop[] = []
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(250) // deja terminar las transiciones CSS antes de medir
    stops.push(await page.evaluate(inspectFocused))
    if (stops[stops.length - 1].name === 'Guardar') break
    await page.keyboard.press('Tab')
  }

  // CA03: orden lógico de tabulación
  const order = stops.map(s => (s.name.startsWith('Quitar ') ? 'Quitar' : s.name))
  const removes = order.filter(n => n === 'Quitar').length
  expect(removes).toBeGreaterThan(0)
  expect(order.filter(n => n !== 'Quitar')).toEqual([
    'Volver al listado de platos',
    'dish-name',
    'dish-price',
    'dish-category',
    'dish-available',
    'dish-description',
    'add-ingredient',
    'add-quantity',
    'Añadir ingrediente',
    'Cancelar',
    'Guardar'
  ])
  expect(order.slice(6, 6 + removes)).toEqual(Array(removes).fill('Quitar'))

  for (const stop of stops) {
    // 2.4.7: indicador de foco; con outline debe tener contraste >= 3:1
    expect.soft(stop.hasIndicator, `${stop.name}: sin indicador de foco`).toBe(true)
    if (stop.indicatorContrast !== null) {
      expect.soft(stop.indicatorContrast, `${stop.name}: contraste del foco`).toBeGreaterThanOrEqual(3)
    }
    // 2.4.11: el foco no queda oculto por otro elemento
    expect.soft(stop.unobscured, `${stop.name}: tapado por otro elemento`).toBe(true)
    // 2.5.8: objetivos de al menos 24x24
    if (stop.interactive) {
      expect.soft(stop.width, `${stop.name}: ancho`).toBeGreaterThanOrEqual(24)
      expect.soft(stop.height, `${stop.name}: alto`).toBeGreaterThanOrEqual(24)
    }
  }
})
