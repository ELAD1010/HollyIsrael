import { test, expect, type Page } from '@playwright/test'

const landscape = { width: 844, height: 390 }
const portrait = { width: 390, height: 844 }
test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 2, viewport: landscape })

async function phone(p: Page) {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  await p.addInitScript(() => {
    localStorage.setItem(
      'oseem.save.v1',
      JSON.stringify({
        version: 1,
        stars: { holon: 1, holon_parking_conflict: 2 },
        keys: { light: 'KeyN', use: 'KeyP' },
      }),
    )
  })
  await p.goto('/')
  await expect(p.locator('html')).toHaveClass(/touch/)
  const menu = (id: string) =>
    p
      .locator('[data-do=' + id + ']')
      .last()
      .tap()
  const action = (name: string) => p.locator('[data-act=' + name + ']')
  const tap = (name: string) => action(name).tap()
  const context = (name: string) => expect(p.locator('#touch[data-context=' + name + ']')).toBeVisible()
  const cdp = await p.context().newCDPSession(p)
  type Point = { x: number; y: number; id: number }
  const fingers = (event: 'Start' | 'Move' | 'End' | 'Cancel', ...touchPoints: Point[]) =>
    cdp.send('Input.dispatchTouchEvent', {
      type: ('touch' + event) as 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
      touchPoints,
    })
  async function at(key: string, id = 1) {
    const locator = key === 'stick' ? p.locator('#joystick') : action(key)
    await expect(locator).toBeVisible()
    const r = (await locator.boundingBox())!
    return { id, x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }
  async function fit() {
    const problems = await p.locator('#touch button:visible').evaluateAll((nodes) => {
      const bad: string[] = []
      for (const b of nodes) {
        const r = b.getBoundingClientRect()
        if (
          r.width < 43 ||
          r.height < 43 ||
          r.x < 0 ||
          r.y < 0 ||
          r.right > innerWidth ||
          r.bottom > innerHeight ||
          !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        )
          bad.push(b.textContent!)
      }
      if (document.pointerLockElement) bad.push('pointer lock')
      return bad
    })
    expect(problems).toEqual([])
  }
  return { menu, action, tap, context, fingers, at, fit, errors }
}

test('pool touch controls combine analog movement, look and attack, and clear interrupted gestures', async ({
  page: p,
}) => {
  const { menu, tap, action, context, fingers, at, fit, errors } = await phone(p)
  await menu('keys')
  await expect(p.locator('.gesture-guide')).toBeVisible()
  await menu('back')
  await menu('settings')
  await p.locator('[data-set=touchOpacity]').fill('56')
  await menu('back')
  await menu('start')
  await context('film')
  await tap('skip')
  await context('foot')
  await fit()
  await expect(action('light')).toHaveCSS('opacity', '0.56')
  const yaw = await p.evaluate(() => {
    window.game.s!.freeze = true
    return window.game.stage.follow.yaw
  })
  const left = await at('stick')
  const right = { x: 466, y: 163, id: 2 }
  await fingers('Start', left, right)
  await fingers('Move', { ...left, y: left.y - 25 }, { ...right, x: 575 })
  await p.waitForFunction((a) => Math.abs(window.game.stage.follow.yaw - a) > 0.25, yaw)
  const power = await p.evaluate(() => window.game.input.stick!.y)
  expect(power).toBeGreaterThan(0.25)
  expect(power).toBeLessThan(0.8)
  await fingers('Move', { ...left, y: left.y - 85 }, { ...right, x: 620 })
  await p.waitForFunction(() => window.game.s!.hero.vel.length() > 5.5)
  await fingers('Cancel')
  await p.waitForFunction(() => !window.game.input.stick && !window.game.input.touchDown.size)
  const attack = await at('light', 2)
  await fingers('Start', left, attack)
  await fingers('Move', { ...left, x: left.x + 65 }, attack)
  await p.waitForFunction(() => window.game.input.held('right') && !!window.game.s!.hero.attack)
  await fingers('End')
  await p.waitForFunction(() => !window.game.s!.hero.action)
  // Bring a chair into reach without depending on a particular camera position.
  await p.evaluate(() => {
    const s = window.game.s!,
      chair = s.props.find((o) => o.kind === 'chair' && o.available)!
    chair.body.setTranslation({ x: s.hero.pos.x + 1.15, y: 0.49, z: s.hero.pos.z }, true)
  })
  await tap('use')
  await expect(action('throw')).toBeVisible()
  await tap('throw')
  await p.waitForFunction(() => !window.game.s!.hero.held)
  await fingers('Start', left, await at('spray', 2))
  await p.setViewportSize(portrait)
  await p.waitForFunction(() => !window.game.input.stick && !window.game.input.touchDown.size)
  await fingers('End')
  await fit()
  await tap('pause')
  await expect(p.locator('#touch')).toBeHidden()
  await menu('resume')
  await context('foot')
  expect(await p.evaluate(() => window.game.input.touchDown.size)).toBe(0)
  expect(errors).toEqual([])
})

test('parking controls keep throttle independent from steering and switch on exit and entry', async ({
  page: p,
}) => {
  const { menu, tap, action, context, fingers, at, fit, errors } = await phone(p)
  await menu('levels')
  await menu('selectStreet')
  await menu('start')
  await context('film')
  await tap('skip')
  await context('drive')
  await fit()
  await tap('camera')
  await p.waitForFunction(() => window.game.s!.mission!.camera.hood)
  const pad = await at('stick'),
    gas = await at('forward', 2)
  await fingers('Start', pad, gas)
  await fingers('Move', { ...pad, x: pad.x + 32, y: pad.y - 49 }, gas)
  await p.waitForFunction(() => {
    const c = window.game.s!.mission!.player
    return c.speed > 1.3 && c.steer < -0.04
  })
  await expect(action('use')).toBeHidden()
  await fingers('End')
  await fingers('Start', await at('jump'))
  await p.waitForFunction(() => Math.abs(window.game.s!.mission!.player.speed) < 0.1)
  await fingers('End')
  await tap('use')
  await context('foot')
  await tap('use')
  await context('drive')
  await p.evaluate(() => {
    const m = window.game.s!.mission!
    m.phases.go('park')
    m.player.place(7, 0, Math.PI)
  })
  await context('film')
  await tap('skip')
  await context('foot')
  await expect(action('light')).toBeVisible()
  expect(errors).toEqual([])
})

test('cinema touch controls allow leaning, catching, aiming and releasing the throw', async ({ page: p }) => {
  const { menu, tap, context, fingers, at, fit, errors } = await phone(p)
  await p.setViewportSize(portrait)
  await menu('levels')
  await menu('selectCinema')
  await menu('start')
  await context('film')
  await tap('skip')
  await context('watch')
  await tap('kick')
  await p.waitForFunction(() => window.game.s!.theater!.player.action === 'drink')
  await tap('camera')
  await p.waitForFunction(() => window.game.s!.theater!.player.rear)
  await p.setViewportSize({ width: 667, height: 375 })
  await tap('skip')
  await context('seats')
  await fit()
  const pad = await at('stick')
  await fingers('Start', pad)
  await fingers('Move', { ...pad, y: pad.y + 51 })
  await p.waitForFunction(() => window.game.s!.theater!.phase === 'cola')
  await fingers('End')
  const hand = await at('use')
  await p.waitForFunction(() => window.game.s!.theater!.canCatch)
  await fingers('Start', hand)
  await fingers('End')
  await tap('target')
  await p.waitForFunction(() => !!window.game.s!.theater!.keyboardTarget)
  await fit()
  await fingers('Start', await at('light'))
  await p.waitForFunction(() => window.game.s!.theater!.player.charge > 0.08)
  await fingers('Cancel')
  await p.waitForFunction(() => window.game.s!.theater!.player.charge < 0)
  expect(await p.evaluate(() => !!window.game.s!.theater!.held)).toBe(true)
  await fingers('Start', await at('light'))
  await p.waitForFunction(() => window.game.s!.theater!.player.charge > 0.08)
  await p.evaluate(() => {
    window.dispatchEvent(new Event('blur'))
  })
  await fingers('End')
  await menu('resume')
  await context('seats')
  await p.waitForFunction(() => window.game.s!.theater!.player.charge < 0)
  expect(await p.evaluate(() => !!window.game.s!.theater!.held)).toBe(true)
  await fingers('Start', await at('light'))
  await p.waitForFunction(() => window.game.s!.theater!.player.charge > 0.08)
  await fingers('End')
  await p.waitForFunction(() => window.game.s!.theater!.phase === 'battle')
  expect(errors).toEqual([])
})
