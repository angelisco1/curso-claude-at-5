import { defineConfig, devices } from '@playwright/test'

/**
 * Tests e2e del monorepo. Un proyecto por app, specs en `e2e/<app>/`
 * y utilidades compartidas en `e2e/shared/`.
 *
 * Para añadir otra app (p. ej. web-empleados):
 *  1. un `webServer` con su `npm run dev:<app>` y su puerto,
 *  2. un proyecto con `testMatch: '<app>/**\/*.spec.ts'` y su `baseURL`.
 */
export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/shared/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    trace: 'retain-on-failure'
  },
  projects: [
    {
      name: 'web-admin',
      testMatch: 'web-admin/**/*.spec.ts',
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4200' }
    }
  ],
  webServer: [
    {
      command: 'npm run dev:api',
      url: 'http://localhost:3000/health',
      reuseExistingServer: true,
      timeout: 60_000
    },
    {
      command: 'npm run dev:admin',
      url: 'http://localhost:4200',
      reuseExistingServer: true,
      timeout: 180_000
    }
  ]
})
