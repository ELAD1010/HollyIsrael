import { mkdir } from 'node:fs/promises'
import { preview } from 'vite'
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
await mkdir('test-results/static', { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 4196, strictPort: true } })
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome' })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
    else if (msg.type() === 'warning') console.log('warning', msg.text().slice(0, 120))
  })
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.status() + ' ' + res.url())
  })
  await page.goto('http://127.0.0.1:4196/')
  await page.locator('[data-do=start]').waitFor()
  for (let [width, height] of [
    [1024, 768],
    [1920, 1080],
    [2560, 1080],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(520)
    const visible = await page.locator('.rack').evaluate((n) => {
      let r = n.getBoundingClientRect()
      return r.left > 0 && r.right < innerWidth && r.top >= 0 && r.bottom <= innerHeight
    })
    console.log(width, height, 'menu fits', visible)
    assert(visible)
    await page.screenshot({ path: 'test-results/static/prod' + width + '.jpg', quality: 80 })
  }
  assert.equal(await page.evaluate(() => typeof window.game), 'undefined')
  await page.locator('[data-do=start]').click()
  await page.locator('#cine').waitFor()
  await page.keyboard.press('Enter')
  await page.waitForSelector('#wave')
  await page.keyboard.press('F3')
  assert.equal(await page.getByRole('button', { name: /כלי פיתוח/ }).count(), 0)
  await page.keyboard.down('KeyW')
  await page.waitForTimeout(530)
  await page.keyboard.up('KeyW')
  await page.keyboard.press('Escape')
  await page.locator('[data-do=home]').click()
  await page.locator('[data-do=start]').waitFor()
  console.log('production QA', errors)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.httpServer.closeAllConnections()
  await server.close()
}
