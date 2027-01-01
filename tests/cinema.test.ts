import { expect, test, beforeAll } from 'vitest'
import R from '@dimforge/rapier3d-compat'
import { Session } from '../src/levels/session'
import { cinema } from '../src/cinema/timeline'
import { catchGrade, solid } from '../src/cinema/projectiles'
import { seat } from '../src/cinema/seating'
import type { Input, Action } from '../src/core/input'
beforeAll(async () => {
  await R.init()
})
const keys = (...pressed: Action[]) =>
  ({
    pressed: (k: Action) => pressed.includes(k),
    held: (k: Action) => pressed.includes(k),
    dx: 0,
    dy: 0,
    zoom: 0,
  }) as Input
test.each([30, 60, 120])('catch windows at %i Hz', (hz) => {
  for (let i = 0; i <= hz; i++)
    expect(catchGrade(1 - i / hz)).toBe(i / hz >= 0.9 ? 'perfect' : i / hz >= 0.65 ? 'normal' : 'miss')
})
test('complete film, tutorials, fight and exit through inputs', () => {
  const s = new Session(cinema, () => {}),
    m = s.theater!
  let me = false
  const seen = new Set<string>()
  for (let i = 0; i < 15000 && !s.ended; i++) {
    const actions: Action[] = []
    seen.add(m.phase)
    if (m.dialogue.cue?.id === 'me') me = true
    const f = m.threat

    if (m.canCatch && f!.left < 0.095) actions.push('use')
    else if (f && f.left < 0.132 && f.left > 0.11) actions.push('jump')
    const input = keys(...actions)
    if (m.held && m.targets[0]) {
      const v = m.targets[0].center.sub(m.player.pos)
      v.y -= 1.25
      const speed = 0.00255
      input.dx = (-Math.atan2(v.x, v.z) - m.player.yaw) / speed
      input.dy = (m.player.pitch + 0.242 - Math.atan2(v.y, Math.hypot(v.x, v.z))) / speed
      if (m.player.charge < 0) actions.push('light')
    }
    s.step(
      1 / 60,
      { ...input, pressed: (k) => actions.includes(k), held: (k) => actions.includes(k) } as Input,
      0,
    )
  }
  expect(seen.size).toBe(15)
  expect(Number.isInteger(m.stats.score)).toBe(true)
  expect(me).toBe(true)
  expect(s.ended).toBe('win')
  expect(m.stats.kills).toBe(8)
  expect(m.stats.perfect).toBeGreaterThan(3)
  expect(m.foes.every((f) => f.pos.z > 24)).toBe(true)
  expect(m.finisher).toBe(true)
  s.dispose()
})
test('checkpoint, camera, seat switching and an empty cup holder', () => {
  const s = new Session(cinema, () => {}),
    m = s.theater!
  m.skip()
  m.skip()
  m.phases.go('battle')
  const copy = new Session(cinema, () => {})
  copy.theater!.restore(JSON.parse(JSON.stringify(m.checkpoint)))
  expect(copy.theater!.drops).toHaveLength(2)
  m.tick(1 / 60, keys('kick'))
  expect(m.held?.kind).toBe('medium')
  m.tick(1 / 60, keys('sprint', 'right'))
  expect(m.player.col).toBe(-2)
  expect(solid(seat(4, -1).addScalar(0.36))).toBe(true)
  copy.dispose()
  s.dispose()
})

test('dodged drinks can be retrieved and the tutorial survives loss of the original thrower', () => {
  const s = new Session(cinema, () => {}),
    m = s.theater!
  m.phases.go('cola')
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 450 && !m.nearby; i++) m.tick(1 / 60, keys('back'))
    expect(m.nearby?.kind).toBe('medium')
    m.tick(1 / 60, keys('kick'))
    m.tick(1 / 60, keys('light'))
    for (let i = 0; i < 80; i++) m.tick(1 / 60, keys())
  }
  expect(m.foes[2].hp).toBe(0)
  expect(m.phase).toBe('cola')
  for (let i = 0; i < 450 && !m.canCatch; i++) m.tick(1 / 60, keys())
  expect(m.canCatch).toBe(true)
  m.tick(1 / 60, keys('use'))
  expect(m.phase).toBe('battle')
  s.dispose()
})
test('the audience can call the usher without ending the battle, blocked cups do less damage', () => {
  const s = new Session(cinema, () => {}),
    m = s.theater!
  m.phases.go('battle')
  m.annoy(100)
  expect(m.audience.alert).toBe(true)
  expect(m.audience.people.some((a) => a.mode === 'usher')).toBe(true)
  m.incoming(m.foes[2], 'large', m.player.center)
  for (let i = 0; i < 82; i++) m.tick(1 / 60, keys('dodge'))
  expect(s.hero.hp).toBe(94)
  expect(m.phase).toBe('battle')
  expect(m.splat).toBeLessThan(0.1)
  s.dispose()
})
test('missing the family combo gives another chance to catch, and a late skip saves a win', () => {
  const s = new Session(cinema, () => {}),
    m = s.theater!
  m.phases.go('boss')
  m.ai.phase = 3
  m.boss.hp = 66
  let missed = false
  for (let i = 0; i < 1300; i++) {
    if (m.threat?.special) missed = true
    if (missed && m.canCatch && !m.threat?.special) break
    m.tick(1 / 60, keys('back'))
  }
  expect(missed).toBe(true)
  expect(m.canCatch).toBe(true)
  expect(m.threat!.special).toBe(false)
  m.phases.go('finish')
  m.skip()
  expect(s.ended).toBe('win')
  expect(m.foes.every((f) => f.pos.z > 24)).toBe(true)
  s.dispose()
})
test('stereo reel timing, flash beats and final credits', () => {
  const s = new Session(cinema, () => {}),
    m = s.theater!
  m.skip()
  m.movie.tick(6.42)
  expect(m.movie.beat).toBe('flash')
  const blue = m.movie.color
  m.movie.tick(6)
  expect(m.movie.caption).toContain('מלחמת החניות')
  expect(m.movie.color).not.toEqual(blue)
  m.movie.tick(24)
  expect(m.movie.caption).toContain('ימית')
  m.movie.credits = 0
  expect(m.movie.caption).toBe('הסוף')
  s.dispose()
})

test('a last-second dodge and seat change do not freeze the hero behind the seat during dialogue', () => {
  const s = new Session(cinema, () => {}),
    m = s.theater!
  m.phases.go('noise')
  m.phases.time = 17.19
  m.player.reaction = 0.28
  m.tick(1 / 60, keys('left', 'sprint', 'back', 'dodge', 'jump'))
  expect(m.phase).toBe('argue')
  for (let i = 0; i < 120; i++) m.tick(1 / 60, keys())
  expect(m.player.col).toBe(-2)
  expect(m.player.switching).toBe(false)
  expect(m.player.protect).toBe(false)
  expect(m.player.lean).toBeCloseTo(0)
  expect(m.player.duck).toBeCloseTo(0)
  expect(m.player.reaction).toBeLessThanOrEqual(0)
  s.dispose()
})
test('a second windup cannot retarget a projectile already in flight after changing seats', () => {
  const s = new Session(cinema, () => {}),
    m = s.theater!
  m.phases.go('battle')
  const f = m.foes[1]
  m.ai.barrage(f, 3)
  for (let i = 0; i < 120 && !m.threat; i++) m.tick(1 / 60, keys())
  const first = m.threat!,
    end = first.end.clone()
  m.tick(1 / 60, keys('sprint'))
  for (let i = 0; i < 27; i++) m.tick(1 / 60, keys())
  expect(m.ai.pending?.foe).toBe(f)
  expect(f.aim.x).not.toBeCloseTo(end.x)
  expect(first.end.toArray()).toEqual(end.toArray())
  for (let i = 0; i < 31; i++) m.tick(1 / 60, keys())
  expect(m.stats.dodged).toBe(1)
  expect(s.hero.hp).toBe(100)
  s.dispose()
})

test('a short direction and Shift press between two frames still moves towards the requested seat', () => {
  const s = new Session(cinema, () => {}),
    m = s.theater!
  m.skip()
  for (const col of [-2, -3, -4]) {
    const tap = keys('left', 'sprint')
    tap.held = () => false
    m.tick(1 / 60, tap)
    for (let i = 0; i < 30; i++) m.tick(1 / 60, keys())
    expect(m.player.col).toBe(col)
    expect(m.player.switching).toBe(false)
  }
  s.dispose()
})

test.each(['hit', 'shield', 'duck', 'away', 'interrupted'] as const)(
  'photographer warning, exposure and recovery (%s)',
  (mode) => {
    const s = new Session(cinema, () => {}),
      m = s.theater!
    m.phases.go('battle')
    for (let i = 0; i < 600 && !m.flashTimer; i++) m.tick(1 / 60, keys())
    expect(m.flashTimer).toBeGreaterThan(1)
    const photographer = m.foes[4]
    if (mode === 'interrupted') photographer.set('ReactToHit', 1)
    if (mode === 'away') m.player.face(false)
    for (let i = 0; i < 80; i++)
      m.tick(1 / 60, mode === 'shield' ? keys('dodge') : mode === 'duck' ? keys('back') : keys())
    expect(m.glare > 2).toBe(mode === 'hit')
    expect(m.bulbTime > 0).toBe(mode !== 'interrupted')
    for (let i = 0; i < 135; i++) m.tick(1 / 60, keys())
    expect(m.glare).toBe(0)
    s.dispose()
  },
)
