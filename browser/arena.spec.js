import { test, expect } from '@playwright/test'
import { once } from 'node:events'
import express from 'express'
import { arena } from '../server/app.js'
let local, server, base
test.beforeAll(async () => {
  local = arena({
    file: ':memory:',
    env: { MAX_CALLS: '0' },
    transport: () => {
      throw Error('Network disabled')
    },
  })
  const app = express()
  app.use('/api', local.api)
  app.use(express.static('dist'))
  app.get(['/audience', '/screen'], (_, res) => res.sendFile('index.html', { root: 'dist' }))
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  base = 'http://127.0.0.1:' + server.address().port
})
test.afterAll(() => {
  server.close()
  local.close()
})
const button = (p, name) => p.getByRole('button', { name, exact: true }).first()
const click = (p, name) => button(p, name).click({ timeout: 5000 })
async function studio(page, width = 1440, height = 940) {
  await page.setViewportSize({ width, height })
  await page.goto(base + '/')
  await expect(button(page, 'Launch experiment')).toBeVisible()
  await fit(page)
}
async function fit(p) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
}
test('two-window privacy, actual recording dimensions, subtitle movement and historical replay', async ({
  page,
  context,
}) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await studio(page)
  await click(page, 'Launch experiment')
  const opened = context.waitForEvent('page')
  await click(page, 'Open Arena')
  const screen = await opened
  await screen.setViewportSize({ width: 1920, height: 1080 })
  await expect(screen.locator('.composition')).toHaveCSS('height', '1080px')
  await expect(screen.locator('button,input')).toHaveCount(0)
  await click(page, 'Secret message')
  await page.locator('dialog textarea').fill('Secret agent 19283')
  await click(page, 'Send now')
  await expect(page.getByText('Secret agent 19283')).toBeVisible()
  await expect(screen.locator('body')).not.toContainText('Secret agent')
  await click(page, 'Next turn')
  await expect(screen.locator('.captions strong')).toHaveText('Vera Volt')
  await click(page, '16:9')
  await screen.setViewportSize({ width: 1080, height: 1920 })
  await expect(screen.locator('.composition')).toHaveCSS('height', '1920px')
  await expect(screen.locator('.composition')).toHaveCSS('width', '1080px')
  await page.getByPlaceholder('Speak as Defendant…').fill('W'.repeat(900))
  await click(page, 'Send')
  await expect(screen.locator('.captions strong')).toHaveText('Defendant')
  await expect
    .poll(() =>
      screen
        .locator('.captions')
        .evaluate((e) => e.scrollHeight <= e.clientHeight && e.scrollWidth <= e.clientWidth),
    )
    .toBeTruthy()
  await click(page, 'Replay')
  await expect(button(page, 'Exit replay')).toBeVisible()
  let starts = 0
  page.on('request', (r) => {
    if (r.url().endsWith('/action') && r.postDataJSON().kind === 'step') starts++
  })
  await page.getByLabel('Timeline', { exact: true }).fill('0')
  await expect(screen.locator('.captions strong')).toHaveText('Vera Volt')
  await page.waitForTimeout(2500)
  expect(starts).toBe(0)
  await click(page, 'Exit replay')
  await page.reload()
  await expect(page.getByText('Turn 1/12 · Round 1/6')).toBeVisible()
  expect(errors).toEqual([])
})
test('phone, templates, saved runs, public snapshot, audience vote, transcript and captions', async ({
  page,
}) => {
  await studio(page, 390, 844)
  await click(page, 'Launch experiment')
  await click(page, 'Next turn')
  await expect(page.getByText('Turn 1/12 · Round 1/6')).toBeVisible()
  await fit(page)
  await click(page, 'Studio')
  await click(page, 'Live AI')
  await page.locator('.template').click()
  await click(page, 'Survival')
  await expect(page.locator('.castCard')).toHaveCount(3)
  await click(page, 'Director')
  await expect(page.locator('.plate').first()).toContainText('Vera Volt')
  await click(page, 'Transcript')
  await fit(page)
  page.on('dialog', (d) => d.accept(d.defaultValue()))
  await click(page, 'Save Short')
  await expect(page.getByText('Short 1')).toBeVisible()
  const file = page.waitForEvent('download')
  await click(page, 'SRT')
  expect((await file).suggestedFilename()).toMatch(/\.srt$/)
  await click(page, 'Library')
  await page.locator('.saved').first().getByText('Publish locally').click()
  await expect(button(page, 'Unpublish')).toBeVisible()
  await page.goto(base + '/audience')
  await click(page, 'Watch replay')
  await click(page, 'Vote for this contestant')
  await expect(button(page, 'Vote recorded')).toBeVisible()
  await fit(page)
})
test('complete featured trial with a real host pause and manual verdict', async ({ page }) => {
  await studio(page, 1280, 800)
  await click(page, 'Launch experiment')
  for (let i = 0; i < 26; i++) {
    await expect(page.locator('.controls .primary')).not.toHaveText('Working…')
    const label = await page.locator('.controls .primary').innerText()
    if (label === 'Choose winner') break
    if (label === 'Host response needed') {
      await page.locator('.host input').fill('I always carry a lucky coin.')
      await click(page, 'Send')
    } else await page.locator('.controls .primary').click()
    await page.waitForTimeout(140)
  }
  await expect(page.getByText('Turn 12/12 · Round 6/6')).toBeVisible()
  await click(page, 'Choose winner')
  await click(page, 'Send now')
  await expect(page.locator('.winner')).toContainText('Vera Volt')
  await expect(button(page, 'Next turn')).toHaveCount(0)
})
