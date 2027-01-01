import { beforeAll, beforeEach, afterEach, test, expect } from 'vitest'
import R from '@dimforge/rapier3d-compat'
import { Vector3 as V, PerspectiveCamera } from 'three'
import { Session } from '../src/levels/session'
import { parking } from '../src/levels/parking'
import type { ParkingMission } from '../src/missions/parkingMission'
import { EnemyVehicleController } from '../src/vehicles/enemy'
import { seatFighter } from '../src/vehicles/driving'
import { clearCharge } from '../src/vehicles/route'
import { Follow } from '../src/rendering/camera'
import type { Input } from '../src/core/input'

let s: Session, m: ParkingMission
beforeAll(async () => {
  await R.init()
})
beforeEach(() => {
  s = new Session(parking, () => {})
  m = s.mission!
  m.skip()
  m.player.place(7, 0, Math.PI)
  m.phases.go('argument')
  m.skip()
})
afterEach(() => s.dispose())
function driver() {
  m.black.place(0, 10, Math.PI)
  const ai = new EnemyVehicleController(m.boss, m.fleet, [m.black], true)
  m.boss.held?.release()
  seatFighter(m.boss, m.black, m.black.driver)
  ai.car = m.black
  m.black.engine = true
  ai.change('Drive')
  s.hero.pos.set(0, 0, -9)
  return ai
}
const dt = 1 / 60
test.each([
  [0, 0, Math.PI / 2],
  [0, 0, Math.PI],
  [0, 5, Math.PI / 2],
  [1.35, 0, 0.36],
])('drive around a car at %s,%s yaw %s before attacking', (x, z, yaw) => {
  const ai = driver(),
    c = m.black
  m.player.place(x, z, yaw)
  expect(clearCharge(m.fleet, c, s.hero.pos)).toBe(false)
  let maxSide = 0,
    warned = 0
  for (let i = 0; i < 900 && ai.state !== 'VehicleAttack'; i++) {
    ai.tick(s, dt)
    if (ai.danger) {
      expect(clearCharge(m.fleet, c, ai.target)).toBe(true)
      warned++
    }
    maxSide = Math.max(maxSide, Math.abs(c.pos.x))
  }
  expect(c.hp).toBe(200)
  expect(ai.state).toBe('VehicleAttack')
  expect(maxSide).toBeGreaterThan(0.75)
  expect(warned * dt).toBeGreaterThanOrEqual(1.85)
  for (let i = 0; i < 160 && !ai.hit; i++) {
    ai.tick(s, dt)
    ai.collide(s)
  }
  expect(s.hero.hp).toBe(40)
})
test('a newly blocked charge is canceled, and cover on a sidewalk is respected', () => {
  const ai = driver()
  ai.tick(s, dt)
  expect(ai.state).toBe('PrepareVehicleAttack')
  m.player.place(0, 0, 0)
  ai.tick(s, dt)
  expect(ai.danger).toBe(false)
  expect(m.black.flash).toBe(false)
  s.hero.pos.set(12, 0, 0)
  for (let i = 0; i < 385; i++) ai.tick(s, dt)
  expect(ai.runs).toBe(0)
  expect(ai.danger).toBe(false)
})
test('dodging during a warning does not drag the committed lane after the player', () => {
  const ai = driver()
  ai.tick(s, dt)
  s.hero.pos.x = 4
  for (let i = 0; i < 280; i++) {
    ai.tick(s, dt)
    ai.collide(s)
  }
  expect(s.hero.hp).toBe(100)
  expect(s.stats.vehicleDodges).toBe(1)
})

const still = { pressed: () => false, held: () => false, dx: 0, dy: 0, zoom: 0 } as unknown as Input
test.each([
  [16.07, 1],
  [7, 3.2],
  [-5.67, 1],
  [9.26, -7],
  [13.7, -7],
  [5.58, 0],
  [15.96, 8.66],
  [0, 1, -0.09],
  [-2, 1, -0.09],
  [7, 3.2, -0.09],
])('camera near street obstacle %s,%s preserves facing during a full orbit', (x, z, pitch = 0.32) => {
  const cam = new PerspectiveCamera(60, 16 / 9, 0.05, 200)
  const follow = new Follow(cam, [], m.fleet)
  follow.pitch = pitch
  s.hero.pos.set(x, 0, z)
  follow.update(dt, s.hero, [], still, s.world, true)
  let maxYaw = 0,
    maxTurn = 0,
    maxStep = 0
  const last = cam.quaternion.clone(),
    eye = cam.position.clone()
  for (let i = 0; i < 360; i++) {
    follow.update(dt, s.hero, [], { ...still, dx: Math.PI / (180 * 0.0025) } as Input, s.world)
    const axis = cam.getWorldDirection(new V())
    maxYaw = Math.max(
      maxYaw,
      Math.abs(
        Math.atan2(
          Math.sin(Math.atan2(axis.x, axis.z) - follow.yaw),
          Math.cos(Math.atan2(axis.x, axis.z) - follow.yaw),
        ),
      ),
    )
    maxStep = Math.max(maxStep, cam.position.distanceTo(eye))
    maxTurn = Math.max(maxTurn, last.angleTo(cam.quaternion))
    eye.copy(cam.position)
    last.copy(cam.quaternion)
  }
  expect(maxYaw).toBeLessThan(0.001)
  expect(maxTurn).toBeLessThan(0.15)
  expect(maxStep).toBeLessThan(0.8)
})
test('sliding along an angled car keeps contact on its real edge', () => {
  const car = m.player
  car.place(0, 0, Math.PI / 4)
  m.navigation()
  const side = car.size[0] / 2 + 0.42
  s.hero.pos.copy(car.local(side, -2))
  for (let i = 0; i < 45; i++) {
    s.hero.lastPos.copy(s.hero.pos)
    const original = car.relative(s.hero.pos)
    s.hero.pos.copy(car.local(side - 0.06, original.z + 0.08))
    m.separate(s.hero)
    const relative = car.relative(s.hero.pos)
    expect(relative.x).toBeCloseTo(side, 4)
    expect(relative.z - original.z).toBeCloseTo(0.08, 4)
  }
})

test.each([
  [0, -4],
  [14, -1],
  [-11, 6],
  [-30, -13],
  [30, 16],
  [3.8, 10],
  [0, 20],
])('reinforcements arrive without moving the player or walking through the sedan from %s,%s', (x, z) => {
  const b = m.boss
  b.pos.set(x, 0, z)
  const start = s.hero.pos.clone()
  m.phases.go('arrival')
  expect(s.hero.pos.distanceTo(start)).toBeLessThan(0.001)
  let worst = 0
  for (let i = 0; i < 1100 && m.phase === 'arrival'; i++) {
    const prev = b.pos.clone()
    s.step(dt, still, m.focusYaw)
    worst = Math.max(worst, b.pos.distanceTo(prev))
    if (!b.seated) expect(m.black.contains(b.pos, 0.37)).toBe(false)
  }
  expect(worst).toBeLessThan(0.14)
  expect(m.phase).toBe('gang')
  expect(m.black.passengers[1].occupant).toBe(b)
  expect(m.friends.every((f) => !f.seated)).toBe(true)
})

test('a clear street still allows looking up above the horizon', () => {
  const cam = new PerspectiveCamera(60, 16 / 9, 0.05, 200)
  const follow = new Follow(cam, [], m.fleet)
  s.hero.pos.set(0, 0, -9)
  follow.pitch = -0.09
  follow.update(dt, s.hero, [], still, s.world, true)
  expect(cam.getWorldDirection(new V()).y).toBeGreaterThan(0.07)
})
test('short reversals and braking do not flip the chase view repeatedly', () => {
  const cam = new PerspectiveCamera(60, 16 / 9, 0.05, 200)
  const update = () => m.camera.update(cam, m.player, still, s.world, dt, false, m.fleet)
  m.player.place(0, 0, Math.PI)
  update()
  m.player.speed = -1
  for (let i = 0; i < 48; i++) update()
  const rear = cam.quaternion.clone()
  m.player.speed = 0
  for (let i = 0; i < 24; i++) update()
  expect(cam.quaternion.angleTo(rear)).toBeLessThan(0.1)
  m.player.speed = 1
  for (let i = 0; i < 60; i++) update()
  expect(cam.getWorldDirection(new V()).z).toBeLessThan(-0.8)
})
