import R from '@dimforge/rapier3d-compat'
import { Vector3 as V, Quaternion, MathUtils as M } from 'three'
import { dir, type Fighter, type Feedback } from '../combat/fighter'
import type { Physics, Solid } from '../physics/world'

export const models = {
  family: [1.93, 4.65, 1.6],
  sport: [2, 4.84, 1.52],
  cross: [2.08, 4.78, 1.82],
  hatch: [1.85, 3.95, 1.62],
  van: [2.15, 5.24, 2.24],
} as const
export type Model = keyof typeof models
export const angle = (v: number) => Math.atan2(Math.sin(v), Math.cos(v))
const up = new V(0, 1, 0)
export class Seat {
  occupant?: Fighter
  reserved?: Fighter
  door = 0
  open = false
  constructor(
    readonly side: number,
    readonly row: number,
  ) {}
  reserve(f: Fighter) {
    if (this.occupant || (this.reserved && this.reserved !== f)) return false
    this.reserved = f
    return true
  }
}
export class Vehicle {
  pos = new V()
  rotation = new Quaternion()
  shape: R.Cuboid
  body: R.RigidBody
  speed = 0
  steer = 0
  spin = 0
  roll = 0
  pitch = 0
  bounce = 0
  vertical = 0
  hp = 200
  engine = false
  braking = false
  reverse = false
  flash = false
  indicator = 0
  stun = 0
  crash = 0
  hidden = false
  passengers = [new Seat(1, 0), new Seat(-1, 0), new Seat(1, 1), new Seat(-1, 1)]
  get driver() {
    return this.passengers[0]
  }
  get size() {
    return models[this.model]
  }
  constructor(
    world: Physics,
    public model: Model,
    x: number,
    z: number,
    public yaw = Math.PI,
  ) {
    const [w, l, h] = this.size
    this.shape = new R.Cuboid(w / 2, h * 0.39, l / 2)
    this.body = world.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
    world.world.createCollider(
      new R.ColliderDesc(this.shape).setTranslation(0, h * 0.51, 0).setFriction(0.45),
      this.body,
    )
    this.place(x, z, yaw)
  }
  place(x: number, z: number, yaw: number) {
    this.pos.set(x, 0, z)
    this.yaw = yaw
    this.speed = 0
    this.steer = 0
    this.rotation.setFromAxisAngle(up, yaw)
    this.body.setTranslation(this.pos, true)
    this.body.setRotation(this.rotation, true)
  }
  local(x: number, z: number, y = 0) {
    return new V(x, y, z).applyAxisAngle(up, this.yaw).add(this.pos)
  }
  relative(p: V) {
    return p.clone().sub(this.pos).applyAxisAngle(up, -this.yaw)
  }
  seatPoint(seat: Seat, outside = false) {
    return this.local(
      seat.side * (outside ? this.size[0] * 0.5 + 0.69 : 0.44),
      seat.row ? -0.97 : 0.17,
      outside ? 0 : -0.166 + (this.size[2] - 1.6) * 0.68,
    )
  }
  contains(p: V, margin = 0.42) {
    const q = this.relative(p)
    return Math.abs(q.x) < this.size[0] / 2 + margin && Math.abs(q.z) < this.size[1] / 2 + margin
  }
  damage(n: number, fx: Feedback) {
    if (this.hp <= 0) return
    const old = this.hp
    this.hp = Math.max(0, this.hp - n)
    this.vertical = 1.6
    this.stun = Math.max(this.stun, n >= 40 ? 1.25 : 0.28)
    if (!this.hp) {
      this.engine = false
      this.speed = 0
    }
    fx('crash', this.pos)
    if (old > 100 && this.hp <= 100) fx('break', this.local(-0.75, this.size[1] / 2))
  }
  animate(dt: number, accel: number) {
    this.roll = M.damp(this.roll, -this.steer * Math.min(0.095, Math.abs(this.speed) * 0.009), 10, dt)
    this.pitch = M.damp(this.pitch, -M.clamp(accel * 0.005, -0.08, 0.08), 10, dt)
    this.vertical += (-105 * this.bounce - 14 * this.vertical) * dt
    this.bounce += this.vertical * dt
    this.spin += (this.speed * dt) / 0.36
    this.stun = Math.max(0, this.stun - dt)
    this.crash = Math.max(0, this.crash - dt)
    for (const seat of this.passengers) seat.door = M.damp(seat.door, seat.open ? 1 : 0, 11, dt)
  }
}
export type Command = {
  gas: number
  turn: number
  stop?: boolean
  arc?: { curvature: number; remaining: number }
}
export const brake = { gas: 0, turn: 0, stop: true }
export class Fleet {
  cars: Vehicle[] = []
  walls: { pos: V; shape: R.Cuboid; radius: number; rotation: Quaternion; yaw: number }[]
  identity = new Quaternion()
  constructor(
    public world: Physics,
    public fx: Feedback,
    extra: Solid[] = [],
  ) {
    this.walls = [...world.solids, ...extra].map(([x, z, w, d, h, yaw = 0]) => ({
      radius: Math.hypot(w, d) / 2,
      rotation: yaw ? new Quaternion().setFromAxisAngle(up, yaw) : this.identity,
      yaw,
      pos: new V(x, 0, z),
      shape: new R.Cuboid(w / 2, h / 2, d / 2),
    }))
  }
  add(model: Model, x: number, z: number, yaw = Math.PI) {
    const c = new Vehicle(this.world, model, x, z, yaw)
    this.cars.push(c)
    return c
  }
  blocked(c: Vehicle, p: V, r: Quaternion) {
    const [cx, cz, w, d] = this.world.bounds
    if (Math.abs(p.x - cx) > w / 2 - 2.6 || Math.abs(p.z - cz) > d / 2 - 2.6) return true
    return (
      this.walls.some(
        (b) =>
          p.distanceToSquared(b.pos) < (b.radius + 3) ** 2 &&
          c.shape.intersectsShape(p, r, b.shape, b.pos, b.rotation),
      ) ||
      this.cars.some(
        (b) =>
          c !== b &&
          !b.hidden &&
          p.distanceToSquared(b.pos) < 36 &&
          c.shape.intersectsShape(p, r, b.shape, b.pos, b.rotation),
      )
    )
  }
  // Planar bicycle steering, damped body travel. Kinematic hulls push dynamic props
  // in Rapier. Test the next hull pose before publishing it to the solver.
  drive(c: Vehicle, cmd: Command, dt: number) {
    const before = c.speed
    const gas = c.engine && c.hp && c.stun <= 0 ? cmd.gas : 0
    c.braking = !!cmd.stop || gas * before < 0 || !c.engine || c.stun > 0
    const steering = cmd.arc ? (cmd.arc.curvature * (1 + Math.abs(before) * 0.061)) / 0.31 : cmd.turn
    c.steer = M.damp(c.steer, steering, 9, dt)
    const limit = c.hp < 50 ? 9 : 20
    if (c.braking || !gas)
      c.speed =
        Math.sign(before) * Math.max(0, Math.abs(before) - dt * (cmd.stop ? 22 : c.braking ? 14 : 3.45))
    else c.speed = M.clamp(before + dt * gas * (c.hp < 50 ? 4 : 7.8), -7, limit)
    c.reverse = c.speed < -0.08
    const travel = cmd.arc
      ? Math.sign(c.speed) * Math.min(cmd.arc.remaining, Math.abs(c.speed) * dt)
      : dt * c.speed
    const curvature =
      cmd.arc?.curvature ?? (c.steer * (cmd.stop ? 0.39 : 0.31)) / (1 + Math.abs(c.speed) * 0.061)
    const yaw = c.yaw + travel * curvature
    const next = c.pos.clone().addScaledVector(dir(cmd.arc ? (c.yaw + yaw) / 2 : yaw), travel)
    const rot = new Quaternion().setFromAxisAngle(up, yaw)
    if (c.speed && this.blocked(c, next, rot)) {
      const speed = Math.abs(c.speed)
      if (speed > 2 && !c.crash) {
        c.damage(Math.round(speed * 4.6), this.fx)
        c.crash = 0.7
      }
      c.speed = 0
    } else {
      c.pos.copy(next)
      c.yaw = yaw
      c.rotation.copy(rot)
    }
    c.body.setNextKinematicTranslation(c.pos)
    c.body.setNextKinematicRotation(c.rotation)
    c.animate(dt, (c.speed - before) / dt)
  }
  // Resolve on the nearest free face, even when the first choice is against a wall.
  separate(c: Vehicle, p: V, r = 0.46) {
    if (c.hidden || !c.contains(p, r)) return
    const q = c.relative(p),
      x = c.size[0] / 2 + r + 0.02,
      z = c.size[1] / 2 + r + 0.02
    const candidates = [c.local(x, q.z), c.local(-x, q.z), c.local(q.x, z), c.local(q.x, -z)]
    candidates.sort((a, b) => a.distanceToSquared(p) - b.distanceToSquared(p))
    // A car can pin someone between two bumpers and a wall. Search beyond
    // the nearest faces for a free place to stand in that case.
    const free = (v: V) => {
      this.world.constrain(v, r)
      return !this.cars.some((k) => !k.hidden && k.contains(v, r))
    }
    for (const v of candidates) {
      if (free(v)) {
        p.x = v.x
        p.z = v.z
        return
      }
    }
    for (let distance = 1; distance <= 9; distance += 0.5)
      for (let i = 0; i < 16; i++) {
        const v = p.clone().addScaledVector(dir((i * Math.PI) / 8), distance)
        if (free(v)) {
          p.x = v.x
          p.z = v.z
          return
        }
      }
  }
}
