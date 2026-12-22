import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'

const KEY = 'habit-hero:state'
const start = async (page: Page) => {
  await page.goto('/')
  await page.getByText('يلا نبدأ').click()
  await page.getByRole('button', { name: 'التالي' }).click()
  await page.getByText('ابدأ الرحلة').click()
}
const patch = async (page: Page, p: object) => {
  await page.evaluate(({ k, p }) => localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)!), ...p })), { k: KEY, p })
  await page.reload()
}
const saved = (page: Page) => page.evaluate(k => JSON.parse(localStorage.getItem(k)!), KEY)
const days = (n: number) => Array.from({ length: n }, (_, i) => `2026-01-${String(i + 1).padStart(2, '0')}`)

test('three habits make a step; the seventh opens the Riyadh chest', async ({ page }) => {
  await start(page)
  await patch(page, { journey: { days: days(6), opened: [] } })
  for (const i of [0, 1, 2]) await page.locator('.check').nth(i).click()
  await expect(page.locator('.moment.region')).toContainText('الرياض')
  await page.locator('.moment').click()
  await page.locator('.nav button', { hasText: 'الرحلة' }).click()
  await page.getByRole('button', { name: 'افتح صندوق الرياض' }).click()
  await expect(page.locator('.loot')).toContainText('ذئب')
  expect((await saved(page)).gear.owned).toEqual(['wolf'])
})

test('buying gear spends gold, not the level', async ({ page }) => {
  await start(page)
  await patch(page, { xp: 300 })
  await page.locator('.gold').click()
  await page.getByRole('tab', { name: 'السلاح' }).click()
  await page.locator('.slot', { hasText: 'سيف حديدي' }).click()
  await page.getByText('اشترِ والبس').click()
  await expect(page.locator('.slot.on')).toContainText('سيف حديدي')
  await expect(page.locator('.gold')).toContainText('٥٠')
  expect((await saved(page)).xp).toBe(300)
})

test('the calendar file has the reminders and never names the fortress', async ({ page }) => {
  await start(page)
  await page.locator('.nav button', { hasText: 'التقرير' }).click()
  await page.getByRole('button', { name: 'أضف للتقويم' }).click()
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('.modal .big').click()])
  const ics = readFileSync(await file.path(), 'utf8')
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(7)
  expect(ics).toContain('لحظة ثبات')
  expect(ics).not.toMatch(/الحصن|fortress|https?:/)
})

test('a new user is not warned about habits missed before starting', async ({ page }) => {
  await start(page)
  await expect(page.locator('.quest')).toHaveCount(6)
  await expect(page.locator('.quest.late')).toHaveCount(0)
})

test('the painted hero can be chosen, dressed and swapped back', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message))
  await start(page)
  await expect(page.locator('.stage.ready')).toBeAttached({ timeout: 25000 })
  await page.locator('.nav button').last().click()
  await page.getByRole('button', { name: 'مرسوم بالثوب' }).click()
  await page.getByRole('button', { name: 'نظارة', exact: true }).click()
  expect((await saved(page)).settings.appearance).toMatchObject({ hero: 'painted', glasses: true })
  await page.reload()
  await expect(page.locator('.stage.ready')).toBeAttached({ timeout: 25000 })
  await page.locator('.nav button').last().click()
  await page.getByRole('button', { name: 'ثوب بدون شماغ' }).click()
  await page.getByRole('button', { name: 'بطل أنمي' }).click()
  await expect(page.getByRole('button', { name: 'ثوب وشماغ' })).toHaveCount(0)
  expect(errors).toEqual([])
})

test('choosing the thobe takes off a wardrobe outfit without losing either change', async ({ page }) => {
  await start(page)
  await page.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)!); s.settings.appearance.hero = 'painted'; s.settings.appearance.attire = 'game'; s.gear.owned = ['sand', 'band']; s.gear.equipped = { outfit: 'sand', head: 'band' }; localStorage.setItem(k, JSON.stringify(s)) }, KEY)
  await page.reload()
  await page.locator('.nav button', { hasText: 'البطل' }).click()
  await page.getByRole('tab', { name: 'الزي' }).click()
  const row = page.getByRole('group', { name: 'اللبس' }).locator('.tabs'); expect(await row.evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
  await page.getByRole('button', { name: 'ثوب وشماغ' }).click()
  const s = await saved(page)
  expect(s.gear.equipped).toEqual({}); expect(s.settings.appearance).toMatchObject({ hero: 'painted', attire: 'thobe' })
})
