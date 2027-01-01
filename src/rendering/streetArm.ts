import { MathUtils as M, Vector3 as V } from 'three'
import { segment, type Physics, type Solid } from '../physics/world'
import type { Vehicle } from '../vehicles/vehicle'

// Keep the boom in polar coordinates. A collision changes reach and elevation,
// never the azimuth controlled by the mouse. Low roofs can be cleared from above.
export class StreetArm {
  reach = 0
  height = 0
  private occupied = false
  constructor(private cars: Vehicle[]) {}
  eye(
    world: Physics,
    focus: V,
    forward: V,
    length: number,
    rise: number,
    dt: number,
    snap: boolean,
    own?: Vehicle,
  ) {
    const from = focus.clone().setY(0.1)
    const end = from.clone().addScaledVector(forward, -length)
    const rays = [0, 0.15, -0.15, 0.33, -0.33].map((turn) => {
      const sin = Math.sin(turn),
        cos = Math.cos(turn)
      return {
        end: new V(
          from.x - length * (forward.x * cos + forward.z * sin),
          0.1,
          from.z - length * (forward.z * cos - forward.x * sin),
        ),
        bias: Math.abs(turn) * (0.15 >= Math.abs(turn) ? 2.1 : 4),
      }
    })
    let hard = length,
      preferred = length,
      roof = 0,
      clearance = 0
    const sample = (box: Solid) => {
      const [x, z, w, d, h] = box
      if (
        Math.abs(x - from.x) > length + Math.max(w, d) + 1 ||
        Math.abs(z - from.z) > length + Math.max(w, d) + 1
      )
        return
      if (h > 2.6) {
        if (w <= 1.6 && d <= 1.6) {
          // Ignore thin poles along the line of sight unless the lens itself is close.
          const radius = Math.max(w, d) * 0.5
          const gap = Math.hypot(x - end.x, z - end.z) - radius
          if (gap < 1.2)
            preferred = Math.min(preferred, length - (radius + 1.1) * (1 - M.smoothstep(gap, 0.1, 1.2)))
          return
        }
        for (const ray of rays) {
          const available = length * segment(from, ray.end, box, 0.18)
          if (!ray.bias) hard = Math.min(hard, available)
          preferred = Math.min(preferred, available + ray.bias)
        }
        return
      }
      if (h < 1) return
      const fraction = segment(from, end, box, 0.32)
      if (fraction < 1) {
        const head = focus.y + (own ? 0.22 : 0.57)
        const lift = Math.max(0, h + 0.17 - head) / Math.max(0.14, fraction)
        roof = Math.max(roof, Math.min(head + lift, h + 0.42 + length * 0.36))
      }
      // Only enforce roof clearance at the lens. A car halfway along the ray
      // should ease the view up instead of snapping it to the roof height.
      const yaw = box[5] ?? 0
      const c = Math.cos(yaw),
        s = Math.sin(yaw)
      const dx = end.x - x,
        dz = end.z - z
      const gap = Math.max(Math.abs(c * dx - s * dz) - w / 2, Math.abs(s * dx + c * dz) - d / 2)
      if (gap < 1.45) clearance = Math.max(clearance, M.lerp(h + 0.21, 0.48, M.smoothstep(gap, 0.14, 1.45)))
    }
    for (const solid of world.solids) sample(solid)
    for (const c of this.cars) if (c !== own && !c.hidden) sample([c.pos.x, c.pos.z, ...c.size, c.yaw])
    preferred = Math.max(0.05, preferred)
    const next =
      snap || !this.occupied
        ? preferred
        : M.damp(this.reach, preferred, preferred < this.reach ? 15 : 5.5, dt)
    this.reach = Math.min(next, Math.max(0.02, hard))
    const close = 1 - M.smoothstep(this.reach, 0.4, Math.min(length, 4.1))
    const target = Math.max(roof, focus.y + M.lerp(rise, own ? 3.75 : 2.94, close))
    this.height =
      snap || !this.occupied ? target : M.damp(this.height, target, target > this.height ? 12 : 6, dt)
    this.occupied = true
    const eye = focus.clone().addScaledVector(forward, -this.reach)
    eye.y = Math.max(this.height, clearance, M.lerp(0.48, focus.y + 2.24, close))
    return eye
  }
}
