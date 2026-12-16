import path from 'node:path'
import { test as base, type APIRequestContext, type Page } from '@playwright/test'

export const API_URL = 'http://localhost:3000/api/v1'
export const ADMIN_EMAIL = 'admin@resttek.com'
export const TEST_RESTAURANT_ID = 'rest-1'

export interface AuthSession {
  token: string
  employee: Record<string, unknown>
}

/** Login por API (la contraseña de los usuarios del seed es su propio email). */
export async function apiLogin(request: APIRequestContext, email = ADMIN_EMAIL): Promise<AuthSession> {
  const response = await request.post(`${API_URL}/auth/login`, { data: { email, password: email } })
  if (!response.ok()) {
    throw new Error(`Login por API fallido para ${email}: ${response.status()}`)
  }
  return response.json()
}

/** `storageState` con la sesión que `AuthStore` de web-shared guarda en localStorage. */
export function storageStateFor(session: AuthSession, origin: string) {
  return {
    cookies: [],
    origins: [
      {
        origin,
        localStorage: [
          { name: 'auth_token', value: session.token },
          { name: 'auth_user', value: JSON.stringify(session.employee) }
        ]
      }
    ]
  }
}

/** Borra por API los platos con ese nombre para que el test sea idempotente. */
export async function deleteDishesByName(
  request: APIRequestContext,
  session: AuthSession,
  restaurantId: string,
  name: string
): Promise<void> {
  const headers = { Authorization: `Bearer ${session.token}` }
  const response = await request.get(`${API_URL}/restaurants/${restaurantId}/dishes`, { headers })
  const dishes: Array<{ id: string, name: string }> = await response.json()

  for (const dish of dishes.filter(d => d.name === name)) {
    await request.delete(`${API_URL}/restaurants/${restaurantId}/dishes/${dish.id}`, { headers })
  }
}

/**
 * Prepara una página para demostrar el uso "solo teclado":
 *  - marca `window.__mouseUsed = true` ante cualquier `pointerdown`/`mousedown`,
 *  - muestra en pantalla la tecla pulsada (para que se vea en el vídeo).
 */
export async function installKeyboardOnlyGuard(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __mouseUsed: boolean }
    w.__mouseUsed = false
    const mark = () => { w.__mouseUsed = true }
    window.addEventListener('pointerdown', mark, true)
    window.addEventListener('mousedown', mark, true)

    window.addEventListener('DOMContentLoaded', () => {
      const box = document.createElement('div')
      box.setAttribute('aria-hidden', 'true')
      box.style.cssText = [
        'position:fixed', 'right:16px', 'bottom:16px', 'z-index:99999', 'pointer-events:none',
        'padding:8px 14px', 'border-radius:8px', 'background:#facc15', 'color:#0c0e14',
        'font:600 16px/1.2 Inter,sans-serif', 'opacity:0', 'transition:opacity .15s'
      ].join(';')
      document.body.appendChild(box)
      window.addEventListener('keydown', e => {
        if (e.key === 'Shift') return
        const key = e.key === ' ' ? 'Espacio' : e.key.length === 1 ? e.key : e.key
        box.textContent = `${e.shiftKey ? 'Shift + ' : ''}${key}`
        box.style.opacity = '1'
      }, true)
    })
  })
}

export function mouseWasUsed(page: Page): Promise<boolean> {
  return page.evaluate(() => (window as unknown as { __mouseUsed: boolean }).__mouseUsed === true)
}

/** Pausa breve para que se aprecie el foco en el vídeo. */
export function pause(page: Page, ms = 700): Promise<void> {
  return page.waitForTimeout(ms)
}

/** Pulsa Tab (o Shift+Tab con `shift`) `times` veces con una pausa tras cada pulsación. */
export async function tab(page: Page, times = 1, options: { shift?: boolean } = {}): Promise<void> {
  for (let i = 0; i < times; i++) {
    await page.keyboard.press(options.shift ? 'Shift+Tab' : 'Tab')
    await pause(page, 450)
  }
}

/** Cierra la página y copia el vídeo a `test-results/videos/<name>.webm` con nombre estable. */
export async function saveVideo(page: Page, name: string): Promise<string> {
  const video = page.video()
  if (!video) throw new Error('La página no está grabando vídeo')
  await page.close()
  const target = path.resolve(process.cwd(), 'test-results', 'videos', `${name}.webm`)
  await video.saveAs(target)
  return target
}

/**
 * `test` con sesión de admin ya iniciada (`session`) y `storageState` listo,
 * reutilizable por cualquier spec de cualquier app que use el login de web-shared.
 */
export const test = base.extend<{ session: AuthSession }>({
  session: async ({ request }, use) => {
    await use(await apiLogin(request))
  },
  storageState: async ({ session, baseURL }, use) => {
    await use(storageStateFor(session, new URL(baseURL!).origin))
  }
})

export { expect } from '@playwright/test'
