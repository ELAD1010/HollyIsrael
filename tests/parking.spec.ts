import { test, expect } from '@playwright/test'
import type { Game } from '../src/main'
declare global {
  interface Window {
    game: Game
    nextSection: () => string
  }
}

for (const attack of ['knife', 'car'] as const) {
  test('live gameplay recovers after a ' + attack + ' hit while carrying a knife', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.stack ?? error.message))
    await page.addInitScript(() => {
      localStorage.setItem('oseem.save.v1', JSON.stringify({ version: 1, stars: { holon: 1 } }))
    })
    await page.goto('/')
    await page.locator('[data-do=levels]').click()
    await page.locator('[data-do=selectStreet]').click()
    await page.locator('.choice[data-do=start]').click()
    await page.waitForFunction(() => window.game.mode === 'play')
    // Stage the encounter, then let the real AI, collision and animation loop run.
    await page.evaluate((kind) => {
      const s = window.game.s!,
        m = s.mission!
      m.skip()
      m.player.place(7, 0, Math.PI)
      m.black.place(2.3, 9.3, Math.PI)
      m.phases.go('argument')
      m.skip()
      if (kind === 'car') m.phases.go('chase')
      m.giveKnife(s.hero)
      s.hero.slot = 3
    }, attack)
    await page.waitForFunction(() => window.game.s!.hero.hp < 100, undefined, { timeout: 12000 })
    expect(errors).toEqual([])
    const hit = await page.evaluate(() => {
      const s = window.game.s!
      return { hp: s.hero.hp, time: s.stats.time, held: s.hero.held?.kind, slot: s.hero.slot }
    })
    expect(hit.hp).toBe(attack === 'knife' ? 88 : 40)
    expect(hit.held).toBeUndefined()
    expect(hit.slot).toBe(1)
    await page.keyboard.down('KeyA')
    await page.waitForFunction(
      (time) => {
        const s = window.game.s!
        return s.stats.time > time + 0.5 && !s.hero.action && s.hero.vel.length() > 1
      },
      hit.time,
      { timeout: 5000 },
    )
    await page.keyboard.up('KeyA')
    expect(errors).toEqual([])
  })
}
test('Holon map, driving, confrontation, gang, vehicle boss and ticket ending', async ({ page: p }) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  const click = async (id: string) => p.locator('[data-do="' + id + '"]').click()
  const shot = async (name: string) => {
    await p.waitForTimeout(470)
    await p.screenshot({ path: 'test-results/holon/' + name + '.jpg', quality: 90 })
  }
  await p.goto('/')
  await p.waitForFunction(() => window.game)
  await click('levels')
  await expect(p.locator('[data-do=selectStreet]')).toBeDisabled()
  await p.evaluate(() => {
    localStorage.setItem('oseem.save.v1', JSON.stringify({ version: 1, stars: { holon: 1 } }))
  })
  await p.reload()
  await p.waitForFunction(() => window.game)
  await click('levels')
  await click('selectStreet')
  await shot('map')
  await p.locator('.choice[data-do=start]').click()
  await p.waitForFunction(() => window.game.mode === 'play')
  await p.evaluate(async () => {
    const path = '/tests/parkingPilot.ts'
    const { parkingPilot } = await import(/* @vite-ignore */ path)
    const g = window.game,
      s = g.s!,
      m = s.mission!,
      step = g.step.bind(g)
    g.step = () => {}
    let drive = 0
    const label = () => m.phase + (m.scene ? m.film.index : '')
    window.nextSection = () => {
      const last = label()
      for (let i = 0; i < 5500 && g.mode === 'play'; i++) {
        const keys = parkingPilot(s, drive)
        if (m.searching) drive++
        g.input.held = keys.held
        g.input.pressed = keys.pressed
        g.stage.follow.yaw = keys.face
        step(1 / 60)
        if (g.mode !== 'play') break
        if (label() !== last) {
          if (!m.searching) step(1 / 60)
          break
        }
        if (m.scene && m.film.time > 1.56 && m.film.time <= 1.577) break
        if (
          m.phase === 'chase' &&
          m.attacker?.state === 'PrepareVehicleAttack' &&
          m.attacker.runs === 0 &&
          m.attacker.time < 0.012
        )
          break
        if (
          m.phase === 'gang' &&
          m.attacker?.state === 'VehicleAttack' &&
          m.attacker.time > 0.67 &&
          m.attacker.time <= 0.686
        )
          break
        if (m.phase === 'arrival' && m.phases.time > 5.21 && m.phases.time < 5.23) break
      }
      return g.mode === 'end' ? 'end' : label()
    }
  })
  for (let i = 0; i < 59; i++) {
    const name = await p.evaluate(() => window.nextSection())
    console.log(i, name)
    await shot(String(i).padStart(2, '0') + '-' + name)
    if (name === 'end') break
  }
  expect(errors).toEqual([])
  await expect(p.locator('.result2')).toContainText('עלות החניה: 250')
  expect(await p.evaluate(() => window.game.s!.ended)).toBe('win')
  expect(
    await p.evaluate(
      () => JSON.parse(localStorage.getItem('oseem.save.v1')!).results.holon_parking_conflict.accuracy,
    ),
  ).toBeGreaterThan(85)
})

test('real driving keys, pause, exit, re-entry, skips, reload and checkpoint restart', async ({
  page: p,
}) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  const click = async (id: string) =>
    p
      .locator('[data-do="' + id + '"]')
      .last()
      .click()
  await p.goto('/')
  await p.evaluate(() =>
    localStorage.setItem('oseem.save.v1', JSON.stringify({ version: 1, stars: { holon: 2 } })),
  )
  const select = async () => {
    await p.reload()
    await p.waitForFunction(() => window.game)
    await click('levels')
    await click('selectStreet')
  }
  await select()
  await click('start')
  await p.waitForFunction(() => window.game.mode === 'play')
  await p.keyboard.press('Enter')
  await p.waitForFunction(() => window.game.s?.mission?.phase === 'drive')
  await p.keyboard.press('KeyC')
  await p.waitForFunction(() => window.game.s!.mission!.camera.blend > 0.93)
  await p.screenshot({ path: 'test-results/holon/hood.jpg' })
  await p.keyboard.press('KeyH')
  await p.keyboard.press('KeyC')
  await p.keyboard.press('KeyE')
  await p.waitForFunction(() => window.game.s!.mission!.player.driver.door > 0.75)
  await p.screenshot({ path: 'test-results/holon/door.jpg' })
  await p.waitForFunction(() => window.game.s!.mission!.mode === 'foot')
  await p.keyboard.press('KeyE')
  await p.waitForFunction(() => window.game.s!.mission!.mode === 'vehicle')
  await p.keyboard.down('KeyS')
  await p.waitForFunction(() => window.game.s!.mission!.player.speed < -0.55)
  await p.keyboard.up('KeyS')
  await p.keyboard.down('Space')
  await p.waitForFunction(() => window.game.s!.mission!.player.speed === 0)
  await p.keyboard.up('Space')
  await p.keyboard.press('Escape')
  await click('restart')
  await p.waitForFunction(() => window.game.mode === 'play' && window.game.s?.mission?.phase === 'drive')
  await p.evaluate(async () => {
    const path = '/tests/parkingPilot.ts'
    const { parkingPilot } = await import(/* @vite-ignore */ path)
    const g = window.game,
      s = g.s!
    const held = g.input.held,
      pressed = g.input.pressed
    try {
      for (let frame = 0; frame < 590 && s.mission!.searching; frame++) {
        const k = parkingPilot(s, frame)
        g.input.held = k.held
        g.input.pressed = k.pressed
        g.step(1 / 60)
      }
    } finally {
      g.input.held = held
      g.input.pressed = pressed
    }
  })
  await p.waitForFunction(() => window.game.s!.mission!.phase === 'argument')
  await select()
  await click('checkpoint')
  await p.waitForFunction(() => window.game.mode === 'play' && window.game.s!.mission!.phase === 'argument')
  await p.keyboard.press('Space')
  await p.waitForFunction(() => window.game.s!.mission!.phase === 'duel')
  await p.keyboard.press('Escape')
  await click('restart')
  await p.waitForFunction(() => window.game.mode === 'play' && window.game.s!.mission!.phase === 'duel')
  expect(await p.evaluate(() => window.game.s!.mission!.boss.held?.kind)).toBe('knife')
  expect(errors).toEqual([])
})
