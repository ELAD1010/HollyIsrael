import { test, expect } from '@playwright/test'

test('Hall 7 unlock, film playback, checkpoint, counterthrows, boss and results', async ({ page: p }) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  const click = (s: string) =>
    p
      .locator('[data-do=' + s + ']')
      .last()
      .click()
  const snap = (name: string) => p.screenshot({ path: 'test-results/cinema/' + name + '.jpg', quality: 91 })
  await p.goto('/')
  await click('levels')
  await expect(p.locator('.stages [data-do=selectCinema]')).toBeDisabled()
  await p.evaluate(() =>
    localStorage.setItem(
      'oseem.save.v1',
      JSON.stringify({ version: 1, stars: { holon: 1, holon_parking_conflict: 2 } }),
    ),
  )
  await p.reload()
  await click('levels')
  await click('selectCinema')
  await p.locator('.choice[data-do=start]').click()
  await p.waitForSelector('#hallUI')
  await p.keyboard.press('Enter')
  await expect(p.locator('#speech7')).toContainText('רגע, זה לא אני?')
  await p.waitForFunction(() => window.game.sound.hall?.track.active)
  // Check the actual decoded files, including the shorter battle lines.
  const recordings = await p.evaluate(() => {
    const hall = window.game.sound.hall!
    const lines = window.game.s!.theater!.dialogue.script
    const failures: string[] = []
    for (const [id, line] of Object.entries(lines)) {
      const clip = hall.track.clips.get(id as keyof typeof lines)
      if (!clip || clip.duration > line.seconds) {
        failures.push(id)
        continue
      }
      const pcm = clip.getChannelData(0)
      let energy = 0
      for (const sample of pcm) energy += sample * sample
      if (Math.sqrt(energy / pcm.length) < 0.035) failures.push(id)
    }
    return failures
  })
  expect(recordings).toEqual([])
  await snap('recognition')
  const screen = () => p.evaluate(() => window.game.stage.hall!.decor.screen.video.currentTime)
  const before = await screen()
  expect(before).toBeGreaterThan(0)
  await p.keyboard.press('KeyF')
  await p.waitForFunction(() => window.game.s!.theater!.player.action === 'drink')
  await p.keyboard.press('KeyC')
  await p.waitForFunction(() => window.game.s!.theater!.player.rear)
  await p.keyboard.press('Tab')
  await p.waitForFunction(() => window.game.s!.theater!.player.firstPerson)
  await p.keyboard.press('KeyC')
  await p.waitForFunction(() => window.game.s!.theater!.movie.time > 4)
  expect(await screen()).toBeGreaterThan(before)
  await p.keyboard.press('Escape')
  await p.waitForFunction(() => window.game.stage.hall!.decor.screen.video.paused)
  await click('resume')
  await p.keyboard.press('Enter')
  await expect(p.locator('#goal7')).toContainText('התחמקו')
  await p.keyboard.down('KeyS')
  await expect(p.locator('#goal7')).toContainText('תפסו')
  await p.keyboard.up('KeyS')
  await p.keyboard.press('Escape')
  await click('restart')
  await expect(p.locator('#goal7')).toContainText('תפסו')
  await p.waitForFunction(() => window.game.s!.theater!.canCatch)
  await p.keyboard.press('KeyE')
  await expect(p.locator('#goal7')).toContainText('החזירו')
  await p.mouse.down({ button: 'right' })
  await p.waitForSelector('#aim7')
  await snap('aim')
  await p.mouse.click(720, 405)
  await p.mouse.up({ button: 'right' })
  await p.waitForFunction(() => window.game.s!.theater!.phase === 'battle')
  await snap('battle')
  // Run the same fixed-step loop with inputs. Stop on phase boundaries for the camera.
  const playTo = async (phase: string) => {
    await p.evaluate((phase) => {
      const g = window.game,
        m = g.s!.theater!,
        k = g.input
      for (let i = 0; i < 15000 && m.phase !== phase && !g.s!.ended; i++) {
        if (m.canCatch && m.threat!.left < 0.093) k.edges.add('KeyE')
        else if (m.threat && m.threat.left < 0.132 && m.threat.left > 0.11) k.edges.add('Space')
        if (m.held && m.targets[0]) {
          const v = m.targets[0].center.sub(m.player.pos)
          v.y -= 1.25
          k.dx = (-Math.atan2(v.x, v.z) - m.player.yaw) / 0.00255
          k.dy = (m.player.pitch + 0.242 - Math.atan2(v.y, Math.hypot(v.x, v.z))) / 0.00255
          k.edges.add('Mouse0')
        }
        g.step(1 / 60)
      }
      if (m.phase !== phase && phase !== 'result') throw Error('Reached ' + m.phase + ' instead of ' + phase)
    }, phase)
    await p.waitForTimeout(420)
    await snap(phase)
  }
  await playTo('intro')
  await p.keyboard.press('Enter')
  await expect(p.locator('#lior')).toBeVisible()
  await playTo('finish')
  await playTo('usher')
  await playTo('exit')
  await playTo('ending')
  await playTo('result')
  await expect(p.locator('.hallResult')).toContainText('השלב הושלם!')
  const progress = await p.evaluate(() => JSON.parse(localStorage.getItem('oseem.save.v1')!))
  expect(progress.theater).toBeUndefined()
  expect(progress.results.cinema_city_chaos.kills).toBe(8)
  expect(progress.results.cinema_city_chaos.perfect).toBeGreaterThan(3)
  await click('home')
  await click('start')
  await p.waitForSelector('#cine')
  await p.keyboard.press('Enter')
  await p.waitForSelector('#wave')
  expect(errors).toEqual([])
})

test('Hall 7 screen framing, obstructed close-up, defeat, retries and persisted checkpoint', async ({
  page: p,
}) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  const click = async (id: string) =>
    p
      .locator('[data-do=' + id + ']')
      .last()
      .click()
  await p.setViewportSize({ width: 1024, height: 768 })
  await p.goto('/')
  await p.evaluate(() =>
    localStorage.setItem(
      'oseem.save.v1',
      JSON.stringify({
        version: 1,
        stars: { holon: 2, holon_parking_conflict: 2 },
        settings: { quality: 0, audience: 100, filmQuality: 0, reducedFlash: 1 },
      }),
    ),
  )
  await p.reload()
  await click('levels')
  await click('selectCinema')
  await p.locator('.choice[data-do=start]').click()
  await p.waitForSelector('#hallUI')
  await p.keyboard.press('Enter')
  await p.waitForFunction(() => window.game.s!.theater!.phase === 'watch')
  await p.keyboard.press('Tab')
  await p.waitForFunction(() => window.game.s!.theater!.player.firstPerson)
  for (let i = 0; i < 3; i++) {
    await p.keyboard.down('KeyA')
    await p.keyboard.press('ShiftLeft')
    await p.keyboard.up('KeyA')
    await p.waitForFunction((col) => {
      const player = window.game.s!.theater!.player
      return player.col === col && !player.switching
    }, -2 - i)
  }
  await p.waitForTimeout(450)
  const bounds = await p.evaluate(() => {
    const { cam, hall } = window.game.stage
    const edges: number[] = []
    hall!.decor.hall.traverse((obj) => {
      if (!('material' in obj) || (obj.material as { map?: unknown }).map !== hall!.decor.map) return
      const geo = (obj as import('three').Mesh).geometry.attributes.position
      for (let i = 0; i < geo.count; i++) {
        const v = cam.position.clone().fromBufferAttribute(geo, i)
        obj.localToWorld(v).project(cam)
        edges.push(Math.abs(v.x), Math.abs(v.y))
      }
    })
    return { count: edges.length, max: Math.max(...edges), quality: hall!.decor.screen.surface.width }
  })
  expect(bounds.count).toBeGreaterThan(0)
  expect(bounds.max).toBeLessThan(1)
  expect(bounds.quality).toBe(480)
  await p.screenshot({ path: 'test-results/cinema/aisle.jpg' })
  await p.evaluate(() => {
    const g = window.game,
      m = g.s!.theater!
    m.phases.go('noise')
    m.phases.time = 17.19
    g.input.edges.add('Space')
    g.input.down.add('KeyS')
    for (let i = 0; i < 110; i++) g.step(1 / 60)
    g.input.reset()
  })
  await p.waitForTimeout(410)
  await expect(p.locator('#speech7')).toContainText('חבר')
  await p.screenshot({ path: 'test-results/cinema/closeup.jpg' })
  await p.evaluate(() => {
    const g = window.game,
      m = g.s!.theater!
    m.phases.go('battle')
    for (let i = 0; i < 6000 && !g.s!.ended; i++) g.step(1 / 60)
  })
  await expect(p.locator('.hallResult')).toContainText('הקולה עליכם')
  const resources = []
  for (let i = 0; i < 4; i++) {
    await click('restart')
    await expect(p.locator('#goal7')).toContainText('החזירו')
    await p.waitForFunction(() => window.game.s!.theater!.time > 0.45)
    resources.push(
      await p.evaluate(() => {
        const g = window.game
        return { ...g.stage.renderer.info.memory, bodies: g.s!.world.world.bodies.len() }
      }),
    )
    await p.keyboard.press('Escape')
    await p.waitForSelector('[data-do=restart]')
  }
  expect(resources.at(-1)).toEqual(resources[1])
  await p.reload()
  await click('levels')
  await click('selectCinema')
  await click('cinemaCheckpoint')
  await p.waitForFunction(() => window.game.s?.theater?.phase === 'battle')
  const restored = await p.evaluate(() => {
    const m = window.game.s!.theater!
    return [m.player.col, m.s.hero.hp, m.drops.length, m.stats.kills, m.player.rear]
  })
  expect(restored).toEqual([-4, 100, 2, 0, true])
  expect(errors).toEqual([])
})

test('Hall 7 laptop navigation, outward doors, keyboard aiming and flash recovery', async ({ page: p }) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.setViewportSize({ width: 1366, height: 768 })
  await p.goto('/')
  await p.evaluate(() =>
    localStorage.setItem(
      'oseem.save.v1',
      JSON.stringify({ version: 1, stars: { holon: 2, holon_parking_conflict: 2 } }),
    ),
  )
  await p.reload()
  const choose = async (selector: string) => {
    const button = p.locator(selector)
    await expect(button).toBeVisible()
    for (let i = 0; i < 8 && !(await button.evaluate((e) => document.activeElement === e)); i++)
      await p.keyboard.press('ArrowDown')
    await expect(button).toBeFocused()
    await p.keyboard.press('Enter')
  }
  await choose('nav [data-do=levels]')
  await choose('.stages [data-do=selectCinema]')
  await choose('article .choice[data-do=start]')
  await p.waitForSelector('#hallUI')
  await p.evaluate(() => {
    const g = window.game
    g.s!.theater!.phases.go('settle')
    for (let i = 0; i < 65; i++) g.step(1 / 60)
  })
  await p.waitForFunction(() =>
    window.game.stage.hall!.decor.doors.every((d) => Math.abs(d.rotation.y) > 1.4),
  )
  const doors = await p.evaluate(() =>
    window.game.stage.hall!.decor.doors.map(
      (d, i) => d.localToWorld(d.position.clone().set(i ? -1.1 : 1.1, 0, 0)).z - d.position.z,
    ),
  )
  expect(doors).toHaveLength(2)
  expect(Math.min(...doors)).toBeGreaterThan(1)
  await p.keyboard.press('Enter')
  await p.waitForFunction(() => window.game.s!.theater!.phase === 'watch')
  await p.keyboard.press('ArrowRight')
  await p.waitForFunction(() => window.game.s!.theater!.player.yaw > 0)
  await p.keyboard.press('Equal')
  await p.waitForFunction(() => window.game.s!.theater!.player.zoom < 0)
  await p.keyboard.press('Enter')
  await expect(p.locator('#goal7')).toContainText('התחמקו')
  await p.keyboard.down('KeyS')
  await expect(p.locator('#goal7')).toContainText('תפסו')
  await p.keyboard.up('KeyS')
  await p.waitForFunction(() => window.game.s!.theater!.canCatch)
  await p.keyboard.press('KeyE')
  await expect(p.locator('#goal7')).toContainText('החזירו')
  for (const id of [0, 1]) {
    await p.keyboard.press('KeyL')
    await p.waitForFunction((id) => window.game.s!.theater!.keyboardTarget?.id === id, id)
  }
  await p.keyboard.down('KeyX')
  await p.waitForSelector('#aim7')
  await p.keyboard.press('KeyZ')
  await p.keyboard.up('KeyX')
  await p.waitForFunction(() => window.game.s!.theater!.phase === 'battle')
  await p.waitForFunction(() => window.game.s!.theater!.flashTimer > 0)
  await expect(p.locator('#incoming')).toContainText('פלאש')
  expect(await p.evaluate(() => window.game.stage.hall!.cast.phone.visible)).toBe(true)
  await p.waitForFunction(() => Number(document.getElementById('flare7')?.style.opacity) > 0.82)
  await expect(p.locator('#flare7')).toBeVisible()
  await expect(p.locator('#flare7')).toBeHidden({ timeout: 9000 })
  expect(errors).toEqual([])
})
