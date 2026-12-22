import { test, expect } from '@playwright/test'

test('onboard, log, persist, slip opens a return challenge', async ({ page }) => {
  await page.goto('/')
  await page.getByText('يلا نبدأ').click()
  await page.getByRole('button', { name: 'التالي' }).click()
  await page.getByText('ابدأ الرحلة').click()
  await page.locator('.check').first().click()
  await expect(page.locator('.level')).toContainText('١٠')
  await page.reload()
  await expect(page.locator('.level')).toContainText('١٠')
  await expect(page.locator('.check').first()).toHaveClass(/on/)
  await page.locator('.quest').last().locator('.q-main').click()
  await page.getByText('زلّيت؟').click()
  await page.getByText('سجّل وابدأ من جديد').click()
  await expect(page.locator('.challenges')).toContainText('عقبة الرجوع')
  await expect(page.locator('.level')).toContainText('١٠') // XP untouched by a slip
})
