import { MathUtils as M, Vector3 as V, type PerspectiveCamera } from 'three'
import { dir, heading, type Fighter } from '../combat/fighter'
import type { Controls, Input } from '../core/input'
import type { Physics } from '../physics/world'
import { angle, brake, type Vehicle, type Seat, type Fleet } from './vehicle'
import { StreetArm } from '../rendering/streetArm'
import { save } from '../core/save'
export function input(keys: Controls) {
  return {
    gas: +keys.held('forward') - +keys.held('back'),
    turn: keys.stick ? -keys.stick.x : +keys.held('left') - +keys.held('right'),
    stop: keys.held('jump'),
  }
}
export function seek(car: Vehicle, goal: V, limit: number, dt: number) {
  const delta = angle(heading(car.pos, goal) - car.yaw)
  const range = car.pos.distanceTo(goal)
  if (range < 0.32) return brake
  const speed = Math.min(limit, Math.sqrt(18 * range))
  return {
    turn: M.clamp(delta * 2.3, -1, 1),
    gas: car.speed > speed + 0.25 ? -1 : car.speed < speed ? 1 : 0,
    stop: car.speed * dt > range,
  }
}
export class Chase {
  private arm?: StreetArm
  private reverseHold = 0
  private heading?: number
  orbit = 0
  pitch = 0.31
  idle = 0
  hood = false
  blend = 0
  rear = 0
  update(
    cam: PerspectiveCamera,
    c: Vehicle,
    keys: Input,
    world: Physics,
    dt: number,
    snap = false,
    fleet?: Fleet,
    transfer = false,
  ) {
    if (keys.pressed('camera')) this.hood = !this.hood
    const k = save.settings.sensitivity * 0.003
    this.orbit = angle(this.orbit - keys.dx * k)
    this.pitch = M.clamp(this.pitch + keys.dy * k, 0.04, 0.95)
    this.idle = keys.dx || keys.dy ? 0 : this.idle + dt
    if (this.idle > 1.15 && Math.abs(c.speed) > 0.6) {
      this.orbit = M.damp(this.orbit, 0, 3, dt)
      this.pitch = M.damp(this.pitch, 0.31, 3, dt)
    }
    if (c.speed < -0.6) this.reverseHold = 0.54
    else if (c.speed > 0.3) this.reverseHold = 0
    else this.reverseHold = Math.max(0, this.reverseHold - dt)
    const reverse = keys.held('sprint') || this.reverseHold > 0
    const delta = (reverse ? Math.PI : 0) - this.rear
    this.rear += M.clamp(delta * (1 - Math.exp(-dt * 9)), -dt * 8, dt * 8)
    this.blend = M.damp(this.blend, this.hood && !reverse && !transfer ? 1 : 0, 10, dt)
    if (this.heading === undefined || snap) this.heading = c.yaw
    this.heading += angle(c.yaw - this.heading) * (1 - Math.exp(-dt * 17))
    const view = dir(this.heading + this.orbit + this.rear),
      focus = c.pos.clone().setY(1.35)
    this.arm ??= new StreetArm(fleet?.cars ?? [])
    const eye = this.arm.eye(
      world,
      focus,
      view,
      8.3 * Math.cos(this.pitch),
      8.3 * Math.sin(this.pitch),
      dt,
      snap,
      c,
    )
    const hood = c.local(0, 1.14, 1.39)
    const aim = focus.clone().addScaledVector(view, 2.7)
    eye.lerp(hood, this.blend)
    eye.y += Math.sin(this.blend * Math.PI) * 0.7
    aim.lerp(
      hood
        .clone()
        .addScaledVector(view, 10)
        .setY(0.77 + (this.pitch - 0.31) * -6),
      this.blend,
    )
    cam.position.copy(eye)
    cam.lookAt(aim)
    cam.fov = M.damp(cam.fov, 58 + Math.abs(c.speed) * 0.85 + this.blend * 10, 7, dt)
    cam.updateProjectionMatrix()
  }
}
export function seatFighter(f: Fighter, c: Vehicle, s: Seat) {
  if (!s.reserve(f) && s.occupant !== f) return false
  s.occupant = f
  s.reserved = undefined
  s.open = false
  f.seated = true
  f.body.setEnabled(false)
  f.action = ''
  f.attack = undefined
  f.motion = 'drive'
  f.gait = ''
  f.yaw = c.yaw
  f.pos.copy(c.seatPoint(s))
  f.vel.setScalar(0)
  f.force.setScalar(0)
  return true
}
export function followSeats(c: Vehicle) {
  for (const s of c.passengers)
    if (s.occupant) {
      const p = s.occupant
      p.pos.copy(c.seatPoint(s))
      p.yaw = c.yaw
      p.steering = s === c.driver ? c.steer : 0
    }
}
export class Transfer {
  elapsed = 0
  end: V
  start: V
  startYaw: number
  constructor(
    public fleet: Fleet,
    public f: Fighter,
    public car: Vehicle,
    public seat: Seat,
    public entering: boolean,
  ) {
    this.start = f.pos.clone()
    this.startYaw = f.yaw
    f.seatPhase = entering ? 0 : 1
    this.end = car.seatPoint(seat, !entering)
    if (entering) {
      if (!seat.reserve(f)) throw Error('Seat occupied')
    } else {
      seat.occupant = undefined
      seat.reserved = f
      for (const offset of [0, -1, 1, -2, 2]) {
        const candidate = car.seatPoint(seat, true).addScaledVector(dir(car.yaw), offset)
        fleet.world.constrain(candidate, 0.43)
        if (!fleet.cars.some((k) => !k.hidden && k.contains(candidate))) {
          this.end = candidate
          break
        }
      }
    }
    f.seated = true
    f.body.setEnabled(false)
    f.motion = 'enter'
    f.action = ''
    f.attack = undefined
    f.gait = ''
    f.vel.setScalar(0)
    seat.open = true
  }
  tick(dt: number) {
    this.elapsed += dt
    const { f, car, seat, elapsed: t } = this
    const u = M.smoothstep(t, 0.24, 1.05)
    f.pos.lerpVectors(this.start, this.end, u)
    f.pos.y += Math.sin(u * Math.PI) * 0.12
    const finalYaw = car.yaw + (this.entering ? 0 : seat.side * 1.36)
    f.yaw = this.startYaw + angle(finalYaw - this.startYaw) * u
    f.seatPhase = this.entering ? u : 1 - u
    if (t < 1.07) return false
    seat.open = false
    if (this.entering) seatFighter(f, car, seat)
    else {
      seat.reserved = undefined
      f.seated = false
      f.motion = 'guard'
      f.body.setTranslation(f.pos.clone().setY(0.93), true)
      f.body.setEnabled(true)
      for (const c of this.fleet.cars) this.fleet.separate(c, f.pos)
    }
    this.fleet.fx('door', f.pos)
    return true
  }
}
