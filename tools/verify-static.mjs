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
  // Use only the public UI in the production build with a completed first level.
  await page.evaluate(() => {
    const profile = JSON.parse(localStorage.getItem('oseem.save.v1') || '{"version":1}')
    profile.stars = { holon: 1 }
    localStorage.setItem('oseem.save.v1', JSON.stringify(profile))
  })
  await page.reload()
  await page.locator('[data-do=levels]').click()
  await page.locator('[data-do=selectStreet]').click()
  await page.locator('.choice[data-do=start]').click()
  await page.locator('#movie').waitFor()
  await page.keyboard.press('Enter')
  await page.locator('#speed').waitFor()
  await page.keyboard.down('KeyW')
  await page.waitForFunction(() => Number(document.getElementById('km').textContent) > 12)
  await page.keyboard.up('KeyW')
  await page.screenshot({ path: 'test-results/static/street.jpg', quality: 85 })
  await page.keyboard.press('Escape')
  await page.locator('[data-do=home]').click()
  await page.locator('[data-do=start]').click()
  await page.locator('#cine').waitFor()
  await page.keyboard.press('Enter')
  await page.waitForSelector('#wave')
  await page.keyboard.press('Escape')
  await page.locator('[data-do=home]').click()
  await page.evaluate(() => {
    const profile = JSON.parse(localStorage.getItem('oseem.save.v1'))
    profile.stars.holon_parking_conflict = 2
    localStorage.setItem('oseem.save.v1', JSON.stringify(profile))
  })
  await page.reload()
  await page.locator('[data-do=levels]').click()
  await page.locator('.stages [data-do=selectCinema]').click()
  await page.locator('.choice[data-do=start]').click()
  await page.waitForSelector('#hallUI')
  await page.keyboard.press('Enter')
  await page.getByText('רגע, זה לא אני?').waitFor()
  await page.screenshot({ path: 'test-results/static/cinema.jpg', quality: 90 })
  await page.keyboard.press('Enter')
  await page.waitForSelector('#health7')
  console.log('production QA', errors)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.httpServer.closeAllConnections()
  await server.close()
}
