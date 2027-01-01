import { MathUtils as M, PerspectiveCamera, Vector3 as V } from 'three'
import { StreetArm } from './streetArm'
import type { Fleet } from '../vehicles/vehicle'
import { dir, Fighter, heading } from '../combat/fighter'
import type { Input } from '../core/input'
import { save } from '../core/save'
import { segment, type Physics } from '../physics/world'
type Canopy = { x: number; z: number; r: number; underside: number }
const up = new V(0, 1, 0)
const neutralPitch = 0.32
export class Follow {
  yaw = Math.PI
  pitch = neutralPitch
  get lookPitch() {
    return M.clamp(this.pitch - neutralPitch, -0.38, 0.55)
  }
  distance = save.settings.distance
  shake = 0
  focus = new V()
  lock?: Fighter
  private lockAngle = 0
  private street?: StreetArm
  private shakeTime = 0
  free = false
  constructor(
    public cam: PerspectiveCamera,
    readonly canopies: readonly Canopy[] = [],
    fleet?: Fleet,
  ) {
    if (fleet) this.street = new StreetArm(fleet.cars)
  }
  private clearance(eye: V, ease = false) {
    const dx = eye.x - this.focus.x,
      dz = eye.z - this.focus.z
    const length = Math.max(0.001, Math.hypot(dx, dz))
    for (const { x, z, r, underside } of this.canopies) {
      // Find the last point along the sightline still below the roof. The
      // camera can stay higher when only the player's end is in the shade.
      const x0 = x - this.focus.x,
        z0 = z - this.focus.z
      const along = (x0 * dx + z0 * dz) / length
      const across = Math.abs(x0 * dz - z0 * dx) / length
      const radius = r + (ease ? 1.15 : 0.15)
      if (across >= radius) continue
      const half = Math.sqrt(radius * radius - across * across)
      if (along - half > length || along + half <= 0) continue
      const fraction = Math.min(1, (along + half) / length)
      const maxY = this.focus.y + (underside - 0.25 - this.focus.y) / fraction
      // Start lowering the camera before the edge of the canopy reaches it.
      const nearest = Math.hypot(across, along - M.clamp(along, 0, length))
      const weight = ease ? 1 - M.smoothstep(nearest, r + 0.25, radius) : 1
      eye.y = M.lerp(eye.y, Math.min(eye.y, maxY), weight)
    }
  }
  private cameraCast(world: Physics, eye: V, margin: number) {
    let cut = 1
    for (const solid of world.solids) {
      // A slender pole should not force the overhead wall pivot. Only pull
      // the lens in when it would actually come up against the pole.
      if (solid[2] < 0.5 && this.canopies.some((c) => c.x === solid[0] && c.z === solid[1])) {
        const gap = Math.hypot(eye.x - solid[0], eye.z - solid[1])
        if (gap > 0.55) continue
        cut = Math.min(cut, M.lerp(segment(this.focus, eye, solid, 0.08), 1, M.smoothstep(gap, 0.25, 0.55)))
      } else cut = Math.min(cut, segment(this.focus, eye, solid, margin))
    }
    return cut
  }
  update(dt: number, p: Fighter, enemies: Fighter[], input: Input, world: Physics, snap = false) {
    const k = 0.0025 * save.settings.sensitivity
    if (input.pressed('lock'))
      this.lock = this.lock
        ? undefined
        : enemies
            .filter((e) => e.alive)
            .sort((a, b) => p.pos.distanceToSquared(a.pos) - p.pos.distanceToSquared(b.pos))[0]
    if (this.lock && (!this.lock.alive || this.lock.seated || this.lock.pos.distanceTo(p.pos) > 20))
      this.lock = undefined
    const previousYaw = this.yaw
    this.yaw -= input.dx * k
    this.pitch = M.clamp(this.pitch + input.dy * k, -0.09, 1.03)
    if (this.lock) {
      const diff = heading(p.pos, this.lock.pos) - this.yaw
      this.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * 0.18
    }
    this.distance = M.clamp(this.distance + input.zoom, 3, 10)
    const cam = this.cam,
      f = dir(this.yaw)
    if (this.free) {
      const side = new V(-f.z, 0, f.x)
      cam.position
        .addScaledVector(f, (+input.held('forward') - +input.held('back')) * dt * 12)
        .addScaledVector(side, (+input.held('right') - +input.held('left')) * dt * 12)
      cam.position.y += (+input.held('jump') - +input.held('block')) * dt * 9
      cam.lookAt(
        cam.position
          .clone()
          .add(f)
          .setY(cam.position.y - Math.tan(this.pitch)),
      )
      return
    }
    // Orbit immediately on mouse input while keeping damping for travel and zoom.
    if (!this.street && this.yaw !== previousYaw && !snap)
      cam.position
        .sub(this.focus)
        .applyAxisAngle(up, this.yaw - previousYaw)
        .add(this.focus)
    const busy = enemies.filter((e) => e.alive && e.pos.distanceToSquared(p.pos) < 20).length
    const d = this.distance + Math.min(1.6, busy * 0.42)
    const target = p.pos.clone().setY(1.22 + p.pos.y * 0.53)
    this.focus.lerp(target, snap ? 1 : 1 - Math.exp(-dt * 18))
    const pitch = this.pitch + Math.min(0.19, busy * 0.05)
    // Frame both fighters in a close lock without rotating the movement axes.
    const range = this.lock?.pos.distanceTo(p.pos) ?? Infinity
    const angle = 0.72 * (1 - M.smoothstep(range, 1.45, 5.5))
    this.lockAngle = snap ? angle : M.damp(this.lockAngle, angle, 7, dt)
    const orbit = dir(this.yaw + this.lockAngle)
    const eye = this.focus.clone().addScaledVector(orbit, -d * Math.cos(pitch))
    eye.y += d * Math.sin(pitch)
    eye.y = Math.max(0.48, eye.y)
    if (this.street) {
      // Follow the resolved player position, not a lagging point inside a wall.
      this.focus.x = p.pos.x
      this.focus.z = p.pos.z
      const arm = this.street
      cam.position.copy(
        arm.eye(world, this.focus, orbit, d * Math.cos(pitch), eye.y - this.focus.y, dt, snap),
      )
      const aim = this.focus.clone().addScaledVector(orbit, Math.max(0, 1.2 - arm.reach))
      aim.addScaledVector(f, this.lockAngle * 0.8)
      this.shake = Math.max(0, this.shake - dt * 0.9)
      if (this.shake) {
        // Apply impact motion once, after collision resolution. Never feed it back into the next frame.
        this.shakeTime += dt
        const amplitude = this.shake * Math.min(1, arm.reach / 2)
        aim.y += amplitude * 0.64 * Math.sin(this.shakeTime * 41)
        aim.addScaledVector(new V(-orbit.z, 0, orbit.x), amplitude * 0.38 * Math.sin(this.shakeTime * 30))
      }
      cam.lookAt(aim)
    } else {
      this.clearance(eye, true)
      let cut = this.cameraCast(world, eye, 0.27)
      if (cut * d < 1.65) {
        // Pivot up beside a wall rather than moving the near plane through the head.
        eye.lerp(this.focus, 1 - Math.max(0.005, cut - 0.04))
        eye.y = this.focus.y + 3.24
        cut = this.cameraCast(world, eye, 0.135)
      }
      eye.lerp(this.focus, cut === 1 ? 0 : 1 - Math.max(0.05, cut - 0.02))
      cam.position.lerp(eye, snap || cut < 1 ? 1 : 1 - Math.exp(-dt * 23))
      const clip = this.cameraCast(world, cam.position, 0.2)
      if (clip < 1) cam.position.lerp(this.focus, Math.min(1, 1 - clip + 0.01))
      if (this.focus.distanceToSquared(cam.position) < 2.22) {
        cam.position.copy(this.focus)
        cam.position.y += 3
        cam.position.addScaledVector(f, -0.08)
      }
      this.shake = Math.max(0, this.shake - dt * 0.68)
      if (this.shake) cam.position.addScaledVector(new V().randomDirection(), this.shake)
      this.clearance(cam.position)
      cam.lookAt(this.focus.clone().addScaledVector(f, this.lockAngle * 0.8))
    }
    const sprinting =
      p.motion === 'sprint' ||
      ((p.motion === 'strafe' || p.motion === 'back') && p.vel.lengthSq() > p.speed ** 2 + 1)
    cam.fov = M.damp(cam.fov, sprinting ? 71 : busy ? 65 : 60, 7, snap ? 2 : dt)
    cam.updateProjectionMatrix()
  }
}
