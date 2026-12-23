import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:4173/tilt-game/', screenshot: 'only-on-failure', locale: 'tr-TR' },
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort --bypass-lock',
    url: 'http://localhost:4173/tilt-game/',
    reuseExistingServer: true,
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium', launchOptions: { executablePath: process.env.CI ? undefined : '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader'] } } }],
});
