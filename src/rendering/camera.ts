import { MathUtils as M, PerspectiveCamera, Vector3 as V } from 'three'
import { dir, Fighter, heading } from '../combat/fighter'
import type { Input } from '../core/input'
import { save } from '../core/save'
import type { Physics } from '../physics/world'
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
  free = false
  constructor(public cam: PerspectiveCamera) {}
  update(dt: number, p: Fighter, enemies: Fighter[], input: Input, world: Physics, snap = false) {
    const k = 0.0025 * save.settings.sensitivity
    if (input.pressed('lock'))
      this.lock = this.lock
        ? undefined
        : enemies
            .filter((e) => e.alive)
            .sort((a, b) => p.pos.distanceToSquared(a.pos) - p.pos.distanceToSquared(b.pos))[0]
    if (this.lock && (!this.lock.alive || this.lock.pos.distanceTo(p.pos) > 20)) this.lock = undefined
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
    if (this.yaw !== previousYaw && !snap)
      cam.position.sub(this.focus).applyAxisAngle(up, this.yaw - previousYaw).add(this.focus)
    const busy = enemies.filter((e) => e.alive && e.pos.distanceToSquared(p.pos) < 20).length
    const d = this.distance + Math.min(1.6, busy * 0.42)
    const target = p.pos.clone().setY(1.22 + p.pos.y * 0.53)
    this.focus.lerp(target, snap ? 1 : 1 - Math.exp(-dt * 18))
    const pitch = this.pitch + Math.min(0.19, busy * 0.05)
    const eye = this.focus.clone().addScaledVector(f, -d * Math.cos(pitch))
    eye.y += d * Math.sin(pitch)
    eye.y = Math.max(0.48, eye.y)
    let cut = world.cast(this.focus, eye, 0.27)
    if (cut * d < 1.65) {
      // Pivot up beside a wall rather than moving the near plane through the head.
      eye.lerp(this.focus, 1 - Math.max(0.005, cut - 0.04))
      eye.y = this.focus.y + 3.24
      cut = world.cast(this.focus, eye, 0.135)
    }
    eye.lerp(this.focus, cut === 1 ? 0 : 1 - Math.max(0.05, cut - 0.02))
    cam.position.lerp(eye, snap || cut < 1 ? 1 : 1 - Math.exp(-dt * 23))
    const clip = world.cast(this.focus, cam.position, 0.2)
    if (clip < 1) cam.position.lerp(this.focus, Math.min(1, 1 - clip + 0.01))
    if (this.focus.distanceToSquared(cam.position) < 2.22) {
      cam.position.copy(this.focus)
      cam.position.y += 3
      cam.position.addScaledVector(f, -0.08)
    }
    this.shake = Math.max(0, this.shake - dt * 0.68)
    if (this.shake) cam.position.addScaledVector(new V().randomDirection(), this.shake)
    cam.lookAt(this.focus)
    const sprinting = p.motion === 'sprint' ||
      ((p.motion === 'strafe' || p.motion === 'back') && p.vel.lengthSq() > p.speed ** 2 + 1)
    cam.fov = M.damp(cam.fov, sprinting ? 71 : busy ? 65 : 60, 7, snap ? 2 : dt)
    cam.updateProjectionMatrix()
  }
}
