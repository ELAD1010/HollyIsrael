import R from '@dimforge/rapier3d-compat'
import { Vector3 as V } from 'three'
import { STEP } from '../core/loop'
export type Rect = [x: number, z: number, width: number, depth: number]
export type Solid = [...Rect, height: number] | [...Rect, height: number, yaw: number]
export function inside(p: { x: number; z: number }, [x, z, w, d, , yaw]: number[], pad = 0) {
  const dx = p.x - x,
    dz = p.z - z
  if (!yaw) return Math.abs(dx) < w / 2 + pad && Math.abs(dz) < d / 2 + pad
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  return Math.abs(c * dx - s * dz) < w / 2 + pad && Math.abs(s * dx + c * dz) < d / 2 + pad
}
export function segment(a: V, b: V, [x, z, w, d, h, yaw]: Solid, r = 0.05) {
  if (yaw) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const local = (v: V) => new V((v.x - x) * c - (v.z - z) * s, v.y, (v.x - x) * s + (v.z - z) * c)
    return segment(local(a), local(b), [0, 0, w, d, h], r)
  }
  let lo = 0,
    hi = 1
  for (const [u, v, l, m] of [
    [a.x, b.x, x - w / 2 - r, x + w / 2 + r],
    [a.z, b.z, z - d / 2 - r, z + d / 2 + r],
    [a.y, b.y, -r, h + r],
  ]) {
    const dv = v - u
    if (Math.abs(dv) < 1e-6) {
      if (u < l || u > m) return 1
      continue
    }
    const s = (l - u) / dv,
      t = (m - u) / dv
    lo = Math.max(lo, Math.min(s, t))
    hi = Math.min(hi, Math.max(s, t))
    if (lo > hi) return 1
  }
  return lo
}
export class Physics {
  world = new R.World({ x: 0, y: -15, z: 0 })
  constructor(
    public bounds: Rect,
    public solids: Solid[],
    public pools: Rect[],
  ) {
    this.world.timestep = STEP
    const fixed = (x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) =>
      this.world.createCollider(
        R.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
          .setTranslation(x, y, z)
          .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
          .setFriction(0.62),
      )
    const [x, z, w, d] = bounds
    fixed(x, -0.25, z, w + 1, 0.5, d + 1)
    fixed(0, -2, 0, 180, 0.25, 180)
    for (const [x, z, w, d, h, yaw] of solids) fixed(x, h / 2, z, w, h, d, yaw)
    for (const s of [-1, 1]) {
      fixed(x + s * (w / 2 + 5), 1, z, 0.3, 2, d + 10)
      fixed(x, 1, z + s * (d / 2 + 5), w + 10, 2, 0.3)
    }
  }
  cast(a: V, b: V, r?: number) {
    let fraction = 1
    for (const box of this.solids) fraction = Math.min(fraction, segment(a, b, box, r))
    return fraction
  }
  constrain(p: V, r = 0.4, previous?: V) {
    const [cx, cz, w, d] = this.bounds
    p.x = Math.max(cx - w / 2 + r, Math.min(cx + w / 2 - r, p.x))
    p.z = Math.max(cz - d / 2 + r, Math.min(cz + d / 2 - r, p.z))
    for (const box of this.solids)
      if (inside(p, box, r) && p.y < box[4]) {
        const [x, z, w, d, , yaw = 0] = box
        const c = Math.cos(yaw),
          s = Math.sin(yaw)
        const dx = (p.x - x) * c - (p.z - z) * s,
          dz = (p.x - x) * s + (p.z - z) * c
        const marginX = w / 2 + r,
          marginZ = d / 2 + r
        let slideX = marginX - Math.abs(dx) < marginZ - Math.abs(dz)
        // Keep the contacted face when crossing a corner. Preserve tangential travel.
        if (previous) {
          const outsideX = Math.abs((previous.x - x) * c - (previous.z - z) * s) >= marginX - 1e-5
          const outsideZ = Math.abs((previous.x - x) * s + (previous.z - z) * c) >= marginZ - 1e-5
          if (outsideX !== outsideZ) slideX = outsideX
        }
        const pushX = slideX ? (Math.sign(dx) || 1) * (marginX + 1e-6) - dx : 0
        const pushZ = slideX ? 0 : (Math.sign(dz) || 1) * (marginZ + 1e-6) - dz
        p.x += pushX * c + pushZ * s
        p.z += pushZ * c - pushX * s
      }
  }
  actor(p: V) {
    const b = this.world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y + 0.93, p.z),
    )
    this.world.createCollider(R.ColliderDesc.capsule(0.59, 0.33).setFriction(0.1), b)
    return b
  }
  dispose() {
    this.world.free()
  }
}
