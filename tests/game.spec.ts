import { test, expect, type Page } from '@playwright/test'
import type { Game } from '../src/main'
import type { Fighter } from '../src/combat/fighter'
declare global {
  interface Window {
    game: Game
  }
}
test.use({ actionTimeout: 8500 })
const errors: string[] = []
const shot = (p: Page, name: string) => p.screenshot({ path: 'docs/screens/' + name + '.jpg', quality: 89 })
const click = (p: Page, name: string) => p.locator('[data-do="' + name + '"]').click()
const mode = (p: Page, m: string) => p.waitForFunction((m) => window.game.mode === m, m)
test.beforeEach(async ({ page }) => {
  errors.length = 0
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.goto('/')
  await page.waitForFunction(() => window.game)
  await page.evaluate(() => window.game.ready.then(() => true))
})
test.afterEach(() => expect(errors).toEqual([]))
test('mouse look turns the idle hero and stays in control during strafing and backpedaling', async ({
  page: p,
}) => {
  await click(p, 'start')
  await mode(p, 'intro')
  await p.keyboard.press('Space')
  await mode(p, 'play')
  await p.evaluate(() => {
    window.game.s!.freeze = true
  })
  // Mouse deltas are accumulated between the renderer and the 60 Hz simulation.
  const settleMouse = async () => {
    const time = await p.evaluate(() => window.game.s!.stats.time)
    await p.waitForFunction((t) => window.game.s!.stats.time >= t + 0.05 && !window.game.input.dx, time)
  }
  const read = () =>
    p.evaluate(() => {
      const g = window.game,
        hero = g.s!.hero,
        view = g.stage.actors.get(hero)!
      return {
        yaw: g.stage.follow.yaw,
        facing: hero.yaw,
        model: view.rig.rotation.y,
        tilt: view.neck.rotation.x,
        x: hero.pos.x,
        z: hero.pos.z,
        motion: hero.motion,
        animation: view.anim.name,
      }
    })
  const before = await read()
  await p.mouse.move(720, 405)
  await p.mouse.move(872, 495, { steps: 5 })
  await settleMouse()
  const turned = await read()
  expect(turned.yaw).not.toBeCloseTo(before.yaw)
  expect(turned.facing).toBeCloseTo(turned.yaw)
  expect(turned.model).toBeCloseTo(turned.yaw)
  expect(turned.tilt).not.toBeCloseTo(before.tilt)
  expect(turned.x).toBeCloseTo(before.x)
  expect(turned.z).toBeCloseTo(before.z)
  await p.keyboard.down('a')
  await p.waitForFunction(() => window.game.s!.hero.motion === 'strafe')
  await p.mouse.move(958, 405, { steps: 5 })
  await settleMouse()
  const side = await read()
  expect(side.animation).toMatch(/^strafeLeft/)
  expect(side.yaw).not.toBeCloseTo(turned.yaw)
  expect(side.model).toBeCloseTo(side.yaw)
  await p.keyboard.up('a')
  await p.keyboard.down('d')
  await p.waitForFunction(() => {
    const g = window.game
    return g.stage.actors.get(g.s!.hero)?.anim.name.startsWith('strafeRight')
  })
  expect((await read()).facing).toBeCloseTo(side.yaw)
  await p.keyboard.up('d')
  await p.keyboard.down('s')
  await p.waitForFunction(() => window.game.s!.hero.motion === 'back')
  await p.waitForFunction(() => window.game.s!.hero.vel.length() > 4)
  const back = await read()
  expect(back.yaw).toBeCloseTo(side.yaw)
  expect(back.facing).toBeCloseTo(back.yaw)
  expect(back.model).toBeCloseTo(back.yaw)
  await p.keyboard.up('s')
})
test('close target lock separates both fighters on screen and releases back to free aim', async ({
  page: p,
}) => {
  await click(p, 'start')
  await mode(p, 'intro')
  await p.keyboard.press('Space')
  await mode(p, 'play')
  await p.evaluate(() => {
    const s = window.game.s!
    s.freeze = true
    s.enemies[0].pos.copy(s.hero.pos).z -= 1.55
  })
  const separation = () =>
    p.evaluate(() => {
      const { stage, s } = window.game
      const screenX = (actor: Fighter) => actor.pos.clone().setY(1.5).project(stage.cam).x
      return Math.abs(screenX(s!.hero) - screenX(s!.enemies[0]))
    })
  await p.keyboard.press('Tab')
  await expect.poll(separation).toBeGreaterThan(0.115)
  await shot(p, 'close-lock')
  await p.keyboard.press('Tab')
  await expect.poll(separation).toBeLessThan(0.02)
})
test('parasol stays intact on impact and the camera can look out from under it', async ({ page: p }) => {
  await click(p, 'start')
  await mode(p, 'intro')
  await p.keyboard.press('Space')
  await mode(p, 'play')
  await p.evaluate(() => {
    const g = window.game
    g.s!.freeze = true
    g.s!.hero.pos.set(-5, 0, 4)
    g.stage.follow.yaw = 0
  })
  await p.keyboard.down('Shift')
  await p.keyboard.down('w')
  await p.waitForFunction(() => window.game.s!.hero.pos.z >= 6.42)
  const intact = () =>
    p.evaluate(() => {
      const roofs = window.game.stage.park!.canopies!
      return roofs.length === 4 && roofs.every(({ group }) => group.visible && group.children.length > 0)
    })
  expect(await intact()).toBe(true)
  await p.keyboard.up('w')
  await p.keyboard.up('Shift')
  await p.evaluate(() => {
    window.game.stage.follow.yaw = Math.PI
  })
  await p.waitForFunction(() => window.game.stage.cam.position.z > 9)
  expect(await intact()).toBe(true)
  expect(await p.evaluate(() => window.game.stage.cam.position.y)).toBeLessThan(2.63)
})
test('RTL menu, settings, controls, location map, all intro shots and results loop', async ({ page: p }) => {
  await expect(p.locator('html')).toHaveAttribute('dir', 'rtl')
  await p.waitForTimeout(500)
  await shot(p, 'menu')
  await click(p, 'about')
  await click(p, 'back')
  await click(p, 'keys')
  await click(p, 'key-kick')
  await p.keyboard.press('KeyT')
  await expect(p.locator('[data-do="key-kick"] kbd')).toHaveText('T')
  await click(p, 'defaults')
  await click(p, 'back')
  await click(p, 'settings')
  for (const quality of ['0', '1', '3', '2']) {
    await p.locator('select').selectOption(quality)
    expect(await p.evaluate(() => window.game.stage.renderer.shadowMap.enabled)).toBe(quality !== '0')
  }
  await click(p, 'back')
  await click(p, 'levels')
  await p.waitForTimeout(350)
  await shot(p, 'map')
  await p.getByRole('button', { name: 'התחלת משחק' }).click()
  await mode(p, 'intro')
  for (const [index, name] of ['aerial', 'pool', 'riot', 'hero', 'transition'].entries()) {
    await p.waitForFunction(
      (i) => window.game.cinema?.index === i && window.game.cinema.fraction > 0.56,
      index,
    )
    await shot(p, name)
  }
  await mode(p, 'play')
  await shot(p, 'game')
  expect(await p.evaluate(() => window.game.s!.enemies.some((e) => e.held))).toBeTruthy()
  await p.keyboard.press('Escape')
  await mode(p, 'pause')
  await click(p, 'settings')
  await click(p, 'back')
  await click(p, 'resume')
  await mode(p, 'play')
  // Run a deterministic pilot directly through the input interface in this page's simulation.
  const run = await p.evaluate(async () => {
    const g = window.game
    const modulePath = '/tests/pilot.ts'
    const { pilot } = await import(/* @vite-ignore */ modulePath)
    const s = g.s!,
      waves: number[] = []
    for (let i = 0; i < 15000 && !s.ended; i++) {
      const keys = pilot(s)
      if (!waves.includes(s.wave)) waves.push(s.wave)
      s.step(1 / 60, keys, keys.face)
    }
    g.step(1 / 60)
    return { waves, kills: s.stats.kills, end: s.ended, hp: s.hero.hp }
  })
  console.log('Browser encounter', run)
  expect(run.waves).toEqual([0, 1, 2])
  expect(run.end).toBe('win')
  expect(run.kills).toBe(20)
  await mode(p, 'end')
  await p.waitForTimeout(420)
  await shot(p, 'win')
  await click(p, 'continue')
  await mode(p, 'play')
  expect(await p.evaluate(() => window.game.s!.mission?.phase)).toBe('intro')
  await p.keyboard.press('Escape')
  await click(p, 'home')
  await mode(p, 'home')
  await p.reload()
  await p.waitForFunction(() => window.game)
  await click(p, 'levels')
  await expect(p.locator('.won').first()).toBeVisible()
})
test('skip, real mouse and keyboard, chair throw, defeat, restart and resource counts', async ({
  page: p,
}) => {
  await p.getByRole('button', { name: 'התחלת משחק' }).click()
  await mode(p, 'intro')
  await p.keyboard.press('Space')
  await mode(p, 'play')
  await p.evaluate(() => {
    window.game.s!.freeze = true
  })
  const initial = await p.evaluate(() => ({
    z: window.game.s!.hero.pos.z,
    yaw: window.game.stage.follow.yaw,
    locked: !!document.pointerLockElement,
  }))
  console.log('pointer lock', initial.locked)
  await p.keyboard.down('w')
  await p.waitForTimeout(310)
  await p.keyboard.up('w')
  expect(await p.evaluate(() => window.game.s!.hero.pos.z)).toBeLessThan(initial.z)
  await p.mouse.move(690, 434)
  await p.mouse.move(910, 430, { steps: 6 })
  await p.waitForTimeout(110)
  expect(await p.evaluate(() => window.game.stage.follow.yaw)).not.toBe(initial.yaw)
  await p.mouse.down()
  await p.waitForFunction(() => window.game.s!.hero.action === 'left')
  await p.mouse.up()
  await p.keyboard.down('r')
  await p.waitForFunction(() => window.game.s!.hero.energy < 94)
  await shot(p, 'spray')
  await p.keyboard.up('r')
  await p.evaluate(() => {
    const g = window.game
    g.s!.hero.pos.set(-3.65, 0, 2.62)
    g.s!.hero.vel.setScalar(0)
    g.stage.follow.yaw = Math.PI
  })
  await p.keyboard.press('e')
  await p.waitForFunction(() => window.game.s!.hero.held?.kind === 'chair')
  await p.waitForTimeout(550)
  await shot(p, 'carry')
  expect(
    await p.evaluate(() => {
      const g = window.game
      return g.stage.park!.canopies!.every((o) => o.group.visible && g.stage.cam.position.y < o.underside)
    }),
  ).toBe(true)
  await p.keyboard.press('g')
  await p.waitForFunction(() => window.game.s!.props.some((o) => o.source?.hero))
  await p.keyboard.press('Tab')
  await p.waitForFunction(() => !!window.game.stage.follow.lock)
  await p.keyboard.press('Escape')
  await mode(p, 'pause')
  await click(p, 'resume')
  await p.evaluate(() => {
    const g = window.game
    g.s!.freeze = false
    for (let i = 0; i < 4800 && g.mode === 'play'; i++) g.step(1 / 60)
  })
  await mode(p, 'end')
  await p.waitForTimeout(350)
  await shot(p, 'loss')
  await click(p, 'restart')
  await mode(p, 'play')
  const samples = []
  for (let i = 0; i < 6; i++) {
    await p.waitForTimeout(380)
    samples.push(
      await p.evaluate(() => ({
        ...window.game.stage.renderer.info.memory,
        bodies: window.game.s!.world.world.bodies.len(),
      })),
    )
    await p.keyboard.press('Escape')
    await mode(p, 'pause')
    await click(p, 'restart')
    await mode(p, 'play')
  }
  console.log('restart samples', samples)
  expect(samples.at(-1)!.geometries).toBeLessThanOrEqual(samples[1].geometries + 1)
  expect(samples.at(-1)!.textures).toBeLessThanOrEqual(samples[1].textures + 1)
  expect(samples.at(-1)!.bodies).toBe(samples[1].bodies)
  await p.keyboard.press('Escape')
  await click(p, 'home')
  await p.getByRole('button', { name: 'התחלת משחק' }).click()
  await mode(p, 'intro')
  await p.keyboard.press('Enter')
  await mode(p, 'play')
})
test('measure a visible game, high quality', async ({ page: p }) => {
  await p.getByRole('button', { name: 'התחלת משחק' }).click()
  await mode(p, 'intro')
  await p.keyboard.press('Space')
  await mode(p, 'play')
  await p.waitForTimeout(650)
  const result = await p.evaluate(async () => {
    const r = window.game.stage.renderer,
      gl = r.getContext(),
      ext = gl.getExtension('WEBGL_debug_renderer_info')
    const times: number[] = [],
      first = performance.now()
    while (performance.now() - first < 5000)
      times.push(await new Promise<number>((resolve) => requestAnimationFrame(resolve)))
    const diff = times
      .slice(1)
      .map((n, i) => n - times[i])
      .sort((a, b) => a - b)
    return {
      fps: (1000 * diff.length) / (times.at(-1)! - times[0]),
      p95: diff[Math.floor(0.95 * diff.length)],
      gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
      calls: r.info.render.calls,
      triangles: r.info.render.triangles,
    }
  })
  console.log('1440x810', result)
})
test('rendered three-wave run with a real-time controller and no stat cheats', async ({ page: p }) => {
  await click(p, 'start')
  await mode(p, 'intro')
  await p.evaluate(async () => {
    const path = '/tests/pilot.ts'
    const { pilot } = await import(/* @vite-ignore */ path)
    const g = window.game
    const step = g.step.bind(g)
    g.step = (dt: number) => {
      if (g.mode === 'play' && g.s) {
        const bot = pilot(g.s)
        g.input.held = bot.held
        g.input.pressed = bot.pressed
        g.stage.follow.yaw = bot.face
      }
      step(dt)
    }
  })
  await p.keyboard.press('Enter')
  await mode(p, 'play')
  for (let i = 0; i < 3; i++) {
    await p.waitForFunction((i) => window.game.s!.wave === i && window.game.s!.living.length > 0, i, {
      timeout: 42000,
    })
    await p.waitForTimeout(1720)
    await shot(p, 'wave-' + (i + 1))
  }
  await p.waitForFunction(() => window.game.mode === 'end', null, { timeout: 42000 })
  const final = await p.evaluate(() => ({ end: window.game.s!.ended, ...window.game.s!.stats }))
  console.log('real-time run', final)
  expect(final.end).toBe('win')
  expect(final.kills).toBe(20)
})
test('development overlay opens and closes with F3', async ({ page: p }) => {
  await click(p, 'start')
  await mode(p, 'intro')
  await p.keyboard.press('Space')
  await mode(p, 'play')
  await p.keyboard.press('F3')
  await expect(p.getByRole('button', { name: /כלי פיתוח/ })).toBeVisible()
  await p.keyboard.press('F3')
  await expect(p.getByRole('button', { name: /כלי פיתוח/ })).toBeHidden()
})
