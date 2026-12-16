import { test, expect } from '@playwright/test'

test('inicia sesión y abre el formulario de nuevo plato', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico').fill('admin@resttek.com')
  await page.getByLabel('Contraseña').fill('admin@resttek.com')
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await page.waitForURL('**/dashboard')

  await page.goto('/restaurants/rest-1/dishes/new')

  await expect(page.getByRole('heading', { level: 1, name: 'Nuevo plato' })).toBeVisible()
})
