import { test as base, type APIRequestContext } from '@playwright/test'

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
