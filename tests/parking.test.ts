import { beforeAll, beforeEach, afterEach, expect, test } from 'vitest'
import R from '@dimforge/rapier3d-compat'
import { Vector3 as V } from 'three'
import { Session } from '../src/levels/session'
import { parking } from '../src/levels/parking'
import type { Action } from '../src/core/input'
import type { ParkingMission } from '../src/missions/parkingMission'
import { restore } from '../src/missions/checkpoint'
import { impactDamage, EnemyVehicleController } from '../src/vehicles/enemy'
import { seatFighter } from '../src/vehicles/driving'
import { parkingPilot } from './parkingPilot'
let s: Session, m: ParkingMission
beforeAll(async () => {
  await R.init()
})
beforeEach(() => {
  s = new Session(parking, () => {})
  m = s.mission!
})
afterEach(() => s.dispose())
function run(n: number, ...keys: Action[]) {
  for (let i = 0; i < n; i++)
    s.step(1 / 60, { held: (k) => keys.includes(k), pressed: (k) => !i && keys.includes(k) }, m.focusYaw)
}
function park() {
  m.skip()
  for (let i = 0; i < 587; i++) {
    const keys = parkingPilot(s, i)
    s.step(1 / 60, keys, keys.face)
  }
  expect(m.phase).toBe('argument')
  expect(m.bay.accuracy).toBeGreaterThan(85)
}
test('the bay rejects motion, wrong headings, and short stops', () => {
  const c = m.player
  c.place(7, 0, 1)
  expect(m.bay.detect(c, 1)).toBe(false)
  c.place(7, 0, Math.PI)
  c.speed = 0.9
  expect(m.bay.detect(c, 1)).toBe(false)
  c.speed = 0
  expect(m.bay.detect(c, 0.47)).toBe(false)
  expect(m.bay.detect(c, 0.46)).toBe(true)
})
test('driver opens door, walks out and re-enters without allowing a second occupant', () => {
  m.skip()
  run(1, 'use')
  run(22)
  expect(m.player.driver.door).toBeGreaterThan(0.8)
  expect(m.player.driver.reserve(m.boss)).toBe(false)
  run(52)
  expect(m.mode).toBe('foot')
  run(1, 'use')
  run(72)
  expect(m.mode).toBe('vehicle')
  expect(m.player.driver.occupant).toBe(s.hero)
  expect(m.player.driver.reserve(m.boss)).toBe(false)
  run(28, 'back')
  expect(m.player.speed).toBeLessThan(0)
})
test('knife disarm, pickup and attack use the ordinary prop and action systems', () => {
  park()
  m.skip()
  const knife = m.boss.held!
  expect(knife.kind).toBe('knife')
  s.combat.hit(s.hero, m.boss, 12, new V(), 4)
  expect(knife.owner).toBeUndefined()
  expect(m.boss.action).toBe('disarm')
  s.hero.pos.copy(knife.pos).setY(0)
  run(34, 'use')
  expect(s.hero.held).toBe(knife)
  run(1, 'heavy')
  expect(s.hero.attack?.damage).toBe(22)
})
test.each(['use', 'can', 'fists'] as const)(
  'releasing a picked-up knife with %s leaves it recoverable',
  (key) => {
    park()
    m.skip()
    s.freeze = true
    const knife = m.boss.held!
    knife.release()
    s.hero.pos.copy(knife.pos).setY(0)
    run(32, 'use')
    expect(s.hero.held).toBe(knife)
    run(1, key)
    expect(s.hero.held).toBeUndefined()
    expect(s.hero.slot).toBe(key === 'can' ? 2 : 1)
    expect(knife.available).toBe(true)
    expect(knife.body.isEnabled()).toBe(true)
    expect(knife.source).toBeUndefined()
    run(45)
    expect(Number.isFinite(knife.pos.lengthSq())).toBe(true)
    s.hero.pos.copy(knife.pos).setY(0)
    run(32, 'use')
    expect(s.hero.held).toBe(knife)
  },
)

test('a heavy strike disarms the player during the gang fight and recovery finishes', () => {
  park()
  m.skip()
  m.boss.hp = 54
  run(1)
  run(1, 'skip')
  expect(m.phase).toBe('gang')
  s.hero.hp = 93
  m.giveKnife(s.hero)
  const blade = s.hero.held!
  const heavy = m.friends.find((f) => f.role === 'heavy')!
  heavy.pos.copy(s.hero.pos).add(new V(0, 0, -1.5))
  heavy.state = 'Chase'
  for (let i = 0; i < 70 && s.hero.hp === 93; i++) run(1)
  expect(s.hero.hp).toBe(76)
  expect(s.hero.action).toBe('fall')
  expect(s.hero.held).toBeUndefined()
  expect(blade.available).toBe(true)
  run(75, 'right')
  expect(s.hero.action).toBe('')
  expect(s.hero.vel.length()).toBeGreaterThan(1)
})

test('one vehicle hit per charge, with full dodge immunity', () => {
  park()
  m.skip()
  const ai = new EnemyVehicleController(m.boss, m.fleet, [m.black], true)
  ai.car = m.black
  seatFighter(m.boss, m.black, m.black.driver)
  m.black.speed = 11
  ai.change('VehicleAttack')
  s.hero.pos.copy(m.black.pos)
  ai.collide(s)
  expect(s.hero.hp).toBe(40)
  expect(s.hero.action).toBe('fall')
  s.hero.shield = s.hero.knock = 0
  ai.collide(s)
  expect(s.hero.hp).toBe(40)
  ai.victims.clear()
  s.hero.act('dodge', 0.43)
  ai.collide(s)
  expect(s.hero.hp).toBe(40)
  expect(s.stats.dodges).toBe(1)
  expect([impactDamage(2), impactDamage(8), impactDamage(13), impactDamage(12, true)]).toEqual([
    10, 25, 45, 60,
  ])
})
test('a blocked driver reverses and exits a disabled car', () => {
  park()
  m.skip()
  const c = m.black,
    ai = new EnemyVehicleController(m.boss, m.fleet, [c], true)
  ai.car = c
  seatFighter(m.boss, c, c.driver)
  c.engine = true
  ai.change('Drive')
  c.stun = 1
  s.hero.pos.set(12, 0, 9)
  ai.tick(s, 1 / 60)
  expect(ai.state).toBe('Reverse')
  c.damage(200, s.fx)
  for (let i = 0; i < 85 && !ai.finished; i++) ai.tick(s, 1 / 60)
  expect(ai.finished).toBe(true)
  expect(c.driver.occupant).toBeUndefined()
  expect(m.boss.seated).toBe(false)
})
test.each(['duel', 'arrival', 'boss'])('serialized checkpoint restores %s', (id) => {
  park()
  m.skip()
  if (id !== 'duel') {
    m.boss.hp = 54
    run(1)
  }
  if (id === 'boss') {
    run(460)
    for (const f of m.friends) f.hp = 0
    run(1)
    m.skip()
  }
  const data = JSON.parse(JSON.stringify(m.checkpoint))
  expect(data.id).toBe(id)
  const copy = new Session(parking, () => {})
  try {
    restore(copy.mission!, data)
    expect(copy.mission!.phase).toBe(id)
    expect(copy.hero.hp).toBe(s.hero.hp)
    expect(copy.mission!.boss.hp).toBe(m.boss.hp)
    expect(copy.mission!.fleet.cars.map((c) => c.pos.toArray())).toEqual(
      data.cars.map((c: { pos: number[] }) => c.pos),
    )
    expect(copy.mission!.fleet.cars.map((c) => c.driver.occupant?.id)).toEqual(
      m.fleet.cars.map((c) => c.driver.occupant?.id),
    )
    expect(copy.props.map((o) => o.hp)).toEqual(s.props.map((o) => o.hp))
    expect(copy.mission!.boss.held?.kind).toBe(m.boss.held?.kind)
    copy.step(1 / 60, { held: () => false, pressed: () => false }, Math.PI)
    expect(copy.props.every((o) => Number.isFinite(o.pos.lengthSq()))).toBe(true)
  } finally {
    copy.dispose()
  }
})
test('complete mission using controls, including evasion and a victory skip', () => {
  m.skip()
  const phases = new Set<string>(),
    states = new Set<string>()
  for (let i = 0; i < 11000 && !s.ended; i++) {
    phases.add(m.phase)
    if (m.attacker) states.add(m.attacker.state)
    if (m.scene) {
      m.skip()
      continue
    }
    const keys = parkingPilot(s, i)
    s.step(1 / 60, keys, keys.face)
  }
  expect([...phases]).toEqual([
    'drive',
    'park',
    'argument',
    'duel',
    'arrival',
    'gang',
    'showdown',
    'boss',
    'chase',
    'rage',
    'victory',
  ])
  expect([...states]).toEqual(
    expect.arrayContaining(['ApproachVehicle', 'EnterVehicle', 'VehicleAttack', 'ExitVehicle']),
  )
  expect(s.stats.vehicleDodges).toBeGreaterThan(0)
  expect(s.stats.disabled).toBeGreaterThan(0)
  expect(s.ended).toBe('win')
}, 30000)

test('the reinforcement skip completes every transfer before combat', () => {
  park()
  m.skip()
  m.boss.hp = 54
  run(1)
  expect(m.phase).toBe('arrival')
  run(1, 'skip')
  expect(m.phase).toBe('gang')
  expect(m.friends.filter((f) => !f.seated)).toHaveLength(8)
  expect(m.friends.filter((f) => f.held?.kind === 'knife')).toHaveLength(3)
  expect(m.black.passengers[1].occupant).toBe(m.boss)
  expect(m.arrivals.every((c) => c.passengers.every((k) => !k.reserved && !k.occupant))).toBe(true)
})

test('holding the accelerator yields to the departing car before the parking turn', () => {
  m.skip()
  for (let i = 0; i < 430 && m.phase === 'drive'; i++) run(1, 'forward')
  expect(m.phase).toBe('park')
  expect(m.leaving.pos.z).toBeLessThan(-5)
  expect(m.player.pos.z).toBeGreaterThan(11)
  expect(m.player.pos.z).toBeLessThan(15)
  expect(m.player.hp).toBe(200)
  expect(m.black.hp).toBe(200)
})

test('boss can reach the driver seat from across the street and past a player guarding the door', () => {
  park()
  m.skip()
  m.boss.hp = 54
  run(1)
  run(1, 'skip')
  for (const f of m.friends) f.hp = 0
  run(1)
  m.skip()
  m.boss.pos.set(-14, 0, -6)
  s.hero.pos.copy(m.black.seatPoint(m.black.driver, true))
  m.boss.hp = m.boss.minimumHP
  for (let i = 0; i < 800 && m.black.driver.occupant !== m.boss; i++) run(1)
  expect(m.black.driver.occupant === m.boss).toBe(true)
  expect(m.phase).toBe('chase')
})
