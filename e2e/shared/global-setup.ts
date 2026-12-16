import { execSync } from 'node:child_process'
import { API_URL, ADMIN_EMAIL, TEST_RESTAURANT_ID } from './fixtures'

/**
 * `npm run seed` no es idempotente con ingredientes/platos (usa UUID aleatorios),
 * así que solo se lanza si el usuario admin o los ingredientes del restaurante
 * de pruebas no existen todavía.
 */
async function needsSeed(): Promise<boolean> {
  const login = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_EMAIL })
  })
  if (!login.ok) return true

  const { token } = await login.json()
  const ingredients = await fetch(`${API_URL}/restaurants/${TEST_RESTAURANT_ID}/ingredients`, {
    headers: { Authorization: `Bearer ${token}` }
  })
  if (!ingredients.ok) return true

  const list = await ingredients.json()
  return !Array.isArray(list) || list.length === 0
}

export default async function globalSetup(): Promise<void> {
  if (await needsSeed()) {
    execSync('npm run seed', { stdio: 'inherit' })
  }
}
