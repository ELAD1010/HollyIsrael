import { PerspectiveCamera, Vector3 as V, MathUtils as M } from 'three'
import type { Session } from '../levels/session'
import { dir } from '../combat/fighter'
export class Timeline {
  time = 0
  index = 0
  title = ''
  bars = 1
  fade = 1
  fraction = 0
  constructor(
    public s: Session,
    public cam: PerspectiveCamera,
  ) {}
  tick(dt: number) {
    const s = this.s,
      shot = s.level.shots[this.index],
      p = s.hero
    if (!shot) return true
    const { event } = shot
    this.time += dt
    const u = (this.fraction = Math.min(1, this.time / shot.time)),
      q = M.smootherstep(u, 0, 1)
    this.title = shot.title
    this.bars = event === 'follow' ? 1 - q : 1
    this.fade = Math.max(
      0,
      this.index === 0 ? 1 - u * 5 : 0,
      event === 'enter' || event === 'follow' ? 0 : (u - 0.95) * 14,
    )
    this.cam.position.lerpVectors(new V(...shot.from), new V(...shot.to), q)
    if (event === 'follow') {
      const a = -0.52 - (Math.PI - 0.52) * q
      this.cam.position.copy(p.pos).addScaledVector(dir(a), -M.lerp(3, 5.32, q))
      this.cam.position.y = 1.12 + 1.88 * q
    }
    this.cam.lookAt(new V(...shot.look).lerp(new V(...shot.end), q))
    this.cam.fov = M.lerp(...shot.fov, q)
    this.cam.updateProjectionMatrix()
    if (event) s.level.triggers[event]?.(s, dt, this.time, u, shot)
    if (u >= 1) {
      this.time = 0
      this.fraction = 0
      this.index++
    }
    return this.index === s.level.shots.length
  }
  finish() {
    const s = this.s
    s.hero.pos.set(...s.level.spawn)
    for (const f of s.actors) {
      if (f.target) {
        f.target.reserved = undefined
        f.target = undefined
      }
      f.action = ''
      f.motion = f.held ? 'carry' : 'guard'
      f.state = 'Idle'
    }
    s.fx('wave', s.hero.pos, 0)
  }
}
