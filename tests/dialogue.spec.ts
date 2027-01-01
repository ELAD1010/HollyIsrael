import { test, expect } from '@playwright/test'
import { lines } from '../src/missions/dialogue'

test('the parking voices decode, match subtitles, pause, resume and stop on skip', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  await page.addInitScript(() =>
    localStorage.setItem('oseem.save.v1', JSON.stringify({ version: 1, stars: { holon: 1 } })),
  )
  await page.goto('/')
  await page.locator('[data-do=levels]').click()
  await page.locator('[data-do=selectStreet]').click()
  await page.locator('.choice[data-do=start]').click()
  await page.waitForFunction(() => window.game?.mode === 'play')
  const clips = await page.evaluate(() =>
    Array.from(window.game.sound.speech!.clips, ([id, buffer]) => {
      const samples = buffer.getChannelData(0)
      return { id, duration: buffer.duration, peak: samples.reduce((p, x) => Math.max(p, Math.abs(x)), 0) }
    }),
  )
  expect(clips).toHaveLength(Object.keys(lines).length)
  for (const c of clips) {
    expect(c.duration, c.id).toBeGreaterThan(0.4)
    expect(c.duration, c.id).toBeLessThan(lines[c.id].seconds)
    expect(c.peak, c.id).toBeGreaterThan(0.1)
    expect(c.peak, c.id).toBeLessThan(1)
  }
  await page.evaluate(() => {
    const g = window.game,
      m = g.s!.mission!
    while (m.film.index < 2) m.movie(1 / 60)
  })
  await expect(page.locator('#words')).toHaveText(lines.search.words)
  const speaking = () => page.evaluate(() => window.game.sound.speech?.active)
  expect(await speaking()).toBe(true)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => window.game.mode === 'pause')
  expect(await speaking()).toBe(false)
  await page.locator('[data-do=resume]').click()
  await expect.poll(speaking).toBe(true)
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.game.s!.mission?.phase === 'drive')
  await expect.poll(speaking).toBe(false)
  await page.evaluate(() => {
    const m = window.game.s!.mission!
    m.player.place(7, 0, Math.PI)
    m.phases.go('argument')
    while (!m.dialogue.line) m.movie(1 / 60)
  })
  await expect(page.locator('#words')).toHaveText(lines.mine.words)
  await expect(page.locator('#speaker')).toHaveText('שלומי')
  expect(await speaking()).toBe(true)
  await page.keyboard.press('Space')
  await page.waitForFunction(() => window.game.s!.mission?.phase === 'duel')
  await expect.poll(speaking).toBe(false)
  await expect(page.locator('#sub')).toBeHidden()
  expect(errors).toEqual([])
})
