import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/e2e',
  use: { ...devices['iPhone 15'], browserName: 'chromium', baseURL: 'http://localhost:5173', launchOptions: { executablePath: process.env.PW_CHROMIUM || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } },
  webServer: { command: 'npx vite --port 5173', port: 5173, reuseExistingServer: true },
})
