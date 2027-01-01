import R from '@dimforge/rapier3d-compat'
import { Vector3 as V, MathUtils as M } from 'three'
import { seat, step, rise, slots, rows } from './seating'
import type { Physics } from '../physics/world'
export const cupDamage = { small: 20, medium: 30, large: 45, xl: 60 }
export type Cup = keyof typeof cupDamage
export const impact = {
  popcorn: 3,
  handful: 6,
  barrage: 4,
  bucket: 15,
  bag: 2,
  small: 8,
  medium: 12,
  large: 18,
  xl: 25,
}
export type Snack = keyof typeof impact
export const isCup = (s: Snack): s is Cup => s in cupDamage
export type Drink = { kind: Cup; perfect: boolean; special: boolean }
export function floor(y: number) {
  return M.clamp(Math.round(y / step), 0, rows - 1) * rise
}
export const timing = { normal: 0.35, perfect: 0.1 }
export function catchGrade(left: number, scale = 1) {
  return left < -1e-6 || left > timing.normal * scale + 1e-6
    ? 'miss'
    : left <= timing.perfect * scale + 1e-6
      ? 'perfect'
      : 'normal'
}
export class Flight {
  body: R.RigidBody
  age = 0
  missed = false
  constructor(
    public kind: Snack,
    public origin: V,
    public end: V,
    public duration: number,
    public from: number,
    physics: Physics,
    public special = false,
    public perfect = false,
  ) {
    const v = end.clone().sub(origin).divideScalar(duration)
    v.y += 7.5 * duration
    this.body = physics.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(origin.x, origin.y, origin.z)
        .setLinvel(v.x, v.y, v.z)
        .setCanSleep(false),
    )
    physics.world.createCollider(R.ColliderDesc.ball(0.085).setSensor(true).setCollisionGroups(0), this.body)
  }
  get left() {
    return this.duration - this.age
  }
  get pos() {
    return new V().copy(this.body.translation())
  }
}
export function pointOnArc(start: V, end: V, seconds: number, u: number) {
  const p = start.clone().lerp(end, u)
  p.y += 7.5 * seconds ** 2 * u * (1 - u)
  return p
}
export function solid(p: V) {
  if (Math.abs(p.x) > 11.3 || p.z > 24 || p.z < -7 || p.y > 11 || p.y < floor(p.z) + 0.1) return true
  const r = Math.round((p.z - 0.42) / step)
  if (r < 0 || r >= rows || Math.abs(p.z - r * step - 0.42) > 0.2 || p.y > r * rise + 1.18) return false
  return slots.some((v) => v.row === r && Math.abs(p.x - seat(v.row, v.col).x) < 0.56)
}
export class CatchableProjectileSystem {
  flights: Flight[] = []
  constructor(private physics: Physics) {}
  launch(kind: Snack, a: V, b: V, time: number, from: number, special = false, perfect = false) {
    // The thrower reuses its aim vector for subsequent shots of a volley.
    this.flights.push(new Flight(kind, a.clone(), b.clone(), time, from, this.physics, special, perfect))
  }
  remove(f: Flight) {
    this.physics.world.removeRigidBody(f.body)
    this.flights.splice(this.flights.indexOf(f), 1)
  }
  clear() {
    for (const f of [...this.flights]) this.remove(f)
  }
  get nearest() {
    return this.flights.filter((f) => f.from >= 0 && !f.missed).sort((a, b) => a.left - b.left)[0]
  }
  tick(dt: number, hit: (f: Flight, p: V, block: boolean) => boolean) {
    this.physics.world.timestep = dt
    this.physics.world.step()
    for (const f of [...this.flights]) {
      f.age += dt
      const p = f.pos
      if (hit(f, p, solid(p)) || f.left < -1.5) this.remove(f)
    }
  }
}
export type Drop = { pos: V; kind: Cup; life: number; holder: boolean }
export class DebrisPool {
  index = 0
  parts: { p: V; v: V; t: number; size: number; style: number }[] = []
  burst(pos: V, cola: boolean, limit: number, big = false) {
    for (let i = 0; i < (big ? 48 : 22); i++) {
      const a = this.index++ % limit
      const o = (this.parts[a] ??= { p: new V(), v: new V(), t: 0, size: 0, style: 0 })
      o.p.copy(pos)
      o.v.set(Math.sin(i * 37) * 2, 1 + Math.random() * 3, Math.cos(i * 33) * 2)
      o.t = 3 + Math.random() * 6
      o.size = 0.022 + 0.036 * Math.random()
      o.style = cola ? (i === 0 ? 3 : i % 4 === 1 ? 2 : 1) : 0
    }
  }
  tick(dt: number) {
    for (const b of this.parts)
      if (b.t > 0) {
        b.t -= dt
        b.v.y -= dt * 12
        b.p.addScaledVector(b.v, dt)
        const y = floor(b.p.z) + 0.04
        if (b.p.y < y || (b.v.y < 0 && solid(b.p))) {
          b.p.y = Math.max(y, b.p.y)
          b.v.multiplyScalar(0.45)
          b.v.y *= -0.85
          if (b.style === 1) {
            b.style = 4
            b.v.setScalar(0)
          }
        }
      }
  }
}
