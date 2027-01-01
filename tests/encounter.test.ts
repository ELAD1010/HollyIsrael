import { beforeAll, beforeEach, afterEach, expect, test } from 'vitest'
import R from '@dimforge/rapier3d-compat'
import { Vector3 as V } from 'three'
import { Session } from '../src/levels/session'
import { yamit } from '../src/levels/yamit'
import { STEP } from '../src/core/loop'
import { attacks, WeaponFactory } from '../src/weapons/registry'
import { dir, inArc } from '../src/combat/fighter'
import { inside } from '../src/physics/world'
import type { Action } from '../src/core/input'
import { pilot } from './pilot'
beforeAll(async () => {
  await R.init()
})
let s: Session, events: string[]
beforeEach(() => {
  events = []
  s = new Session(yamit, (k) => events.push(k))
})
afterEach(() => s.dispose())
function run(n: number, ...actions: Action[]) {
  for (let i = 0; i < n; i++)
    s.step(STEP, { held: (k) => actions.includes(k), pressed: (k) => !i && actions.includes(k) }, Math.PI)
}
test('free aim is independent of movement, even diagonally and during a dodge', () => {
  const p = s.hero
  for (const [key, offset] of [
    ['forward', 0],
    ['back', Math.PI],
    ['left', Math.PI / 2],
    ['right', -Math.PI / 2],
  ] as const) {
    p.vel.setScalar(0)
    s.combat.control({ held: (k) => k === key, pressed: () => false }, 0.74, STEP)
    expect(p.yaw).toBe(0.74)
    expect(
      p.vel
        .clone()
        .normalize()
        .dot(dir(0.74 + offset)),
    ).toBeCloseTo(1)
  }
  run(1, 'back', 'right', 'dodge')
  expect(p.yaw).toBe(Math.PI)
  expect(p.vel.x).toBeGreaterThan(0)
  expect(p.vel.z).toBeGreaterThan(0)
  s.combat.control({ held: () => false, pressed: () => false }, -0.6, STEP)
  expect(p.yaw).toBe(-0.6)
})
test('stepping follows actual travel and stops at an obstacle', () => {
  s.freeze = true
  s.hero.pos.set(-5, 0, 9)
  run(24, 'forward')
  expect(s.hero.pos.z).toBeCloseTo(7.57)
  expect(s.hero.gait).toBe('')
  events.length = 0
  run(45, 'forward', 'sprint')
  expect(events).not.toContain('step')
  run(40, 'right', 'block')
  expect(s.hero.gait).toBe('strafe')
  expect(events).toContain('step')
})
test('a light tap during hit stop chains into the second punch', () => {
  s.freeze = true
  s.enemies[0].pos.copy(s.hero.pos).z -= 1.45
  run(8, 'light')
  expect(s.combat.stop).toBeGreaterThan(0)
  run(1, 'light')
  run(20)
  expect(s.hero.action).toBe('right')
})
test('a buffered dodge remembers a released direction through hit stop and recovery', () => {
  s.freeze = true
  s.enemies[0].pos.copy(s.hero.pos).z -= 1.45
  run(8, 'light')
  run(1, 'left', 'dodge')
  run(12)
  expect(s.hero.action).toBe('dodge')
  expect(s.hero.vel.x).toBeLessThan(0)
  expect(s.hero.vel.z).toBeCloseTo(0)
  expect(s.hero.yaw).toBeCloseTo(Math.PI)
})
test('a moving landing keeps momentum and plays one landing sound', () => {
  s.freeze = true
  run(1, 'jump', 'forward')
  events.length = 0
  run(48, 'forward')
  expect(s.hero.action).toBe('land')
  expect(s.hero.vel.z).toBeLessThan(-5)
  expect(events.filter((k) => k === 'step')).toHaveLength(1)
})
test('a lethal blocked hit still triggers knockout', () => {
  s.hero.hp = 1
  s.hero.block = true
  const attacker = s.enemies[0]
  attacker.pos.copy(s.hero.pos).z -= 1
  s.combat.hit(attacker, s.hero, 10, new V(), 3)
  expect(s.hero.action).toBe('fall')
  expect(s.hero.body.isEnabled()).toBe(false)
})
test('a sidestepping punch hits ahead without turning toward a nearby opponent behind', () => {
  s.freeze = true
  const [front, behind] = s.enemies
  front.pos.copy(s.hero.pos).z -= 1.7
  behind.pos.copy(s.hero.pos).z += 1.1
  run(12, 'right', 'light')
  expect(s.hero.yaw).toBe(Math.PI)
  expect(front.hp).toBe(front.max - attacks.left.damage)
  expect(behind.hp).toBe(behind.max)
})
test('turning mid-throw sends the chair along the final mouse heading', () => {
  s.freeze = true
  const chair = s.props[0]
  chair.pos.copy(s.hero.pos)
  chair.reserve(s.hero)
  chair.attach(s.hero)
  run(4, 'throw')
  for (let i = 0; i < 16; i++) s.step(STEP, { held: () => false, pressed: () => false }, Math.PI / 2)
  expect(chair.source).toBe(s.hero)
  expect(chair.body.linvel().x).toBeGreaterThan(0)
  expect(chair.body.linvel().z).toBeCloseTo(0)
})
test('directional attack respects valid active frames and hits each target once', () => {
  const p = s.hero,
    a = attacks.left
  p.swing(a)
  expect(p.valid(1)).toBe(false)
  p.age = a.windup
  expect(p.valid(1)).toBe(true)
  expect(p.valid(1)).toBe(false)
  expect(p.valid(2)).toBe(true)
  p.age += a.active
  expect(p.valid(3)).toBe(false)
  expect(inArc(p.pos, Math.PI, p.pos.clone().add(dir(0)), 2, 120)).toBe(false)
})
test('combo and blocking use stamina, dodge has a finite invulnerable phase', () => {
  s.freeze = true
  run(25, 'light')
  run(1, 'light')
  expect(s.hero.action).toBe('right')
  run(26)
  run(1, 'light')
  expect(s.hero.action).toBe('upper')
  run(43)
  run(1, 'block')
  s.combat.hit(s.enemies[3], s.hero, 10, new V(), 2)
  expect(s.hero.hp).toBe(98)
  run(42)
  run(1, 'dodge')
  expect(s.hero.stamina).toBeLessThan(100)
  s.combat.hit(s.enemies[3], s.hero, 99, new V())
  expect(s.stats.dodges).toBe(1)
  run(25)
  expect(s.hero.invulnerable).toBe(false)
})
test('spray has range, occlusion, multiple victims, reserve release, drain and resistance', () => {
  const [a, b, c] = s.enemies,
    hero = s.hero
  hero.pos.set(10, 0, 6)
  hero.yaw = Math.PI
  a.pos.set(9.6, 0, 4.9)
  b.pos.set(10.2, 0, 4.9)
  c.pos.set(10, 0, 2)
  s.props[0].reserve(a)
  s.combat.mist(1)
  expect(a.blind).toBe(3)
  expect(a.target).toBeUndefined()
  expect(b.blind).toBe(3)
  expect(c.blind).toBe(0)
  expect(hero.energy).toBe(75)
  a.tick(3.1)
  s.combat.mist(1)
  expect(a.blind).toBeLessThan(0)
})
test('player walks, jumps, and cannot exit the deck or walk through planters', () => {
  s.freeze = true
  s.hero.pos.set(10, 0, 7)
  run(60, 'forward')
  expect(s.hero.pos.z).toBeGreaterThan(4.6)
  s.hero.pos.set(0, 0, 5)
  run(10, 'jump')
  expect(s.hero.pos.y).toBeGreaterThan(0.5)
  run(220, 'forward', 'sprint')
  expect(inside(s.hero.pos, yamit.bounds)).toBe(true)
  expect(s.hero.pos.z).toBeLessThan(-8)
  expect(s.hero.pos.y).toBe(0)
})
test('chair reservations are exclusive, animated pickup and release use one physical projectile', () => {
  s.freeze = true
  const prop = s.props[0],
    p = s.hero
  expect(prop.reserve(p)).toBe(true)
  expect(prop.reserve(s.enemies[1])).toBe(false)
  prop.reserved = p.target = undefined
  p.pos.copy(prop.pos).setY(0).z += 1.15
  run(29, 'use')
  expect(p.held).toBe(prop)
  expect(prop.body.isEnabled()).toBe(false)
  run(23, 'throw')
  expect(prop.source).toBe(p)
  expect(prop.body.isEnabled()).toBe(true)
  run(100)
  expect(prop.source).toBeUndefined()
})
test('chair damages a brawler just once, then returns to the prop pool', () => {
  s.freeze = true
  const f = s.enemies[3],
    p = s.hero,
    o = s.props[0]
  f.pos.set(0, 0, -2)
  o.pos.copy(p.pos)
  o.reserve(p)
  o.attach(p)
  o.release(f.pos)
  run(90)
  expect(f.hp).toBe(f.max - 44)
  expect(o.hp).toBe(2)
  expect(o.source).toBeUndefined()
})
test('a thrown chair can fall in the pool and settle on the surface', () => {
  s.freeze = true
  const p = s.hero,
    o = s.props[0]
  p.pos.set(0, 0, -6)
  o.pos.copy(p.pos)
  o.reserve(p)
  o.attach(p)
  o.release(new V(0, 0, -15))
  run(180)
  expect(o.wet).toBe(true)
  expect(Math.abs(o.pos.y)).toBeLessThan(0.25)
})
test('navigation around a planter and unobstructed camera limits', () => {
  const a = new V(10, 0, 6),
    b = new V(10, 0, 1),
    via = s.nav.next(a, b)
  expect(s.world.cast(a, b, 0.35)).toBeLessThan(1)
  expect(s.world.cast(a, via, 0.35)).toBe(1)
  expect(via.x).not.toBe(10)
})
test('enemy pickup, throws, limited concurrent attacks, separation and defeat of idle hero', () => {
  let max = 0,
    carries = 0,
    minimum = 10
  for (let i = 0; i < 3600 && !s.ended; i++) {
    run(1)
    const group = s.living
    max = Math.max(max, group.filter((f) => f.attack || ['wind', 'throw'].includes(f.action)).length)
    if (group.some((f) => f.held)) carries++
    for (let f of group)
      for (let o of group) if (f !== o) minimum = Math.min(minimum, f.pos.distanceTo(o.pos))
  }
  expect(carries).toBeGreaterThan(12)
  expect(max).toBeLessThanOrEqual(2)
  expect(minimum).toBeGreaterThan(0.4)
  expect(s.ended).toBe('lost')
})
test('all three waves can be beaten with real inputs, no stat or health overrides', () => {
  const visited = new Set<number>()
  for (let i = 0; i < 14400 && !s.ended; i++) {
    visited.add(s.wave)
    let keys = pilot(s)
    s.step(STEP, keys, keys.face)
  }
  console.log(
    s.ended,
    s.stats,
    s.hero.hp,
    s.living.map((e) => [e.id, e.state, e.pos.toArray()]),
  )
  expect([...visited]).toEqual([0, 1, 2])
  expect(s.stats.kills).toBe(20)
  expect(s.ended).toBe('win')
}, 20000)
test('example loadouts enforce cooldown, range and durability', () => {
  for (const id of ['stick', 'knife', 'pistol', 'grenade', 'water', 'bottle']) {
    const w = WeaponFactory.create(id)
    expect(WeaponFactory.fire(w, 0, 200)).toBeNull()
    expect(WeaponFactory.fire(w, 0, 1)).toBeTruthy()
    expect(WeaponFactory.fire(w, 0.01, 1)).toBeNull()
  }
})
test('held melee swing consumes one durability per landed attack', () => {
  s.freeze = true
  const f = s.enemies[3],
    p = s.hero,
    o = s.props[0]
  f.pos.set(0, 0, 2.55)
  o.pos.copy(p.pos)
  o.reserve(p)
  o.attach(p)
  run(35, 'light')
  expect(f.hp).toBe(f.max - 35)
  expect(o.hp).toBe(2)
  expect(p.held).toBe(o)
})
test('example area projectile travels before applying radial damage and stun', () => {
  s.freeze = true
  const [a, b, c] = s.enemies
  a.pos.set(-0.8, 0, -3)
  b.pos.set(0.8, 0, -3)
  c.pos.set(5, 0, -3)
  const item = WeaponFactory.create('grenade')
  expect(s.weapons.use(s.hero, item, new V(0, 0, -3), 0)).toBe(true)
  run(10)
  expect(a.hp).toBe(55)
  run(53)
  expect(a.hp).toBe(35)
  expect(b.hp).toBe(35)
  expect(c.hp).toBe(55)
  expect(a.action).toBe('stagger')
  expect(s.weapons.shots).toHaveLength(0)
})

test('three fast taps finish one combo, with no repeated strikes from holding', () => {
  s.freeze = true
  const sequence: string[] = []
  const frames: number[] = []
  for (let frame = 0; frame < 100; frame++) {
    const press = [0, 5, 10].includes(frame)
    s.step(STEP, { held: (k) => k === 'light', pressed: (k) => k === 'light' && press }, Math.PI)
    if (s.hero.attack && s.hero.age === 0) {
      sequence.push(s.hero.action)
      frames.push(frame)
    }
  }
  expect(sequence).toEqual(['left', 'right', 'upper'])
  expect(frames[1]).toBeLessThanOrEqual(18)
  expect(frames[2]).toBeLessThanOrEqual(37)
  expect(events.filter((e) => e === 'trail')).toHaveLength(3)
  expect(s.hero.action).toBe('')
})
test('a heavy input replaces the remaining light taps, a dodge cancels them', () => {
  s.freeze = true
  run(4, 'light')
  run(4, 'light')
  run(3, 'light')
  run(8, 'heavy')
  expect(s.hero.action).toBe('heavy')
  run(46)
  run(5, 'light')
  run(4, 'light')
  run(2, 'light')
  run(3, 'dodge')
  expect(s.hero.action).toBe('dodge')
  run(39)
  expect(events.filter((e) => e === 'whoosh')).toHaveLength(3)
})
test('the first trail and damage share the first active frame', () => {
  s.freeze = true
  const target = s.enemies[0]
  target.pos.copy(s.hero.pos).z -= 1.5
  run(1, 'light')
  while (s.hero.age + STEP < attacks.left.windup) run(1)
  expect(events).not.toContain('trail')
  expect(target.hp).toBe(target.max)
  run(1)
  expect(events).toContain('trail')
  expect(target.hp).toBe(target.max - attacks.left.damage)
})
test('pickup attaches during the bend and preserves an early throw tap', () => {
  s.freeze = true
  const prop = s.props[0],
    p = s.hero
  p.pos.copy(prop.pos).setY(0).z += 1.15
  run(3, 'use')
  run(7, 'throw')
  expect(p.held).toBeUndefined()
  run(1)
  expect(p.held).toBe(prop)
  expect(p.action).toBe('pickup')
  run(10)
  expect(p.action).toBe('throw')
  run(16)
  expect(prop.source).toBe(p)
  expect(events.filter((e) => e === 'equip')).toHaveLength(1)
})
