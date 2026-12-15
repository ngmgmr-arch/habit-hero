import { test, expect } from '@playwright/test'

const onboard = async (page: import('@playwright/test').Page) => {
  await page.getByText('يلا نبدأ').click()
  await page.getByRole('button', { name: 'التالي' }).click()
  await page.getByText('ابدأ الرحلة').click()
}

test('I3: app left open past midnight logs to the new day', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 15, 23, 59, 0) })
  await page.goto('/')
  await onboard(page)
  await page.clock.fastForward('03:00')
  await page.getByText('لاحقاً').click({ timeout: 3000 }).catch(() => {})
  await page.locator('.check').first().click()
  const logs = await page.evaluate(() => JSON.parse(localStorage.getItem('habit-hero:state')!).logs)
  expect(Object.keys(logs)).toEqual(['2026-12-16'])
})

test('M1: emergency reward only after the 10 minute timer', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 15, 20, 0, 0) })
  await page.goto('/')
  await onboard(page)
  await page.locator('.fab').click()
  const btn = page.locator('.emergency .big')
  await expect(btn).toBeDisabled()
  await page.clock.fastForward('10:01')
  await expect(btn).toBeEnabled()
})

test('I4: a broken save shows the app, not a blank screen', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('habit-hero:state', JSON.stringify({ version: 1, habits: [{ id: 'x' }], challenges: {} })))
  await page.reload()
  await expect(page.getByText('يلا نبدأ')).toBeVisible()
})
