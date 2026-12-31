import R from '@dimforge/rapier3d-compat'
import { Vector3 as V } from 'three'
import { STEP } from '../core/loop'
export type Rect = [x: number, z: number, width: number, depth: number]
export type Solid = [...Rect, height: number]
export const inside = (p: { x: number; z: number }, [x, z, w, d]: number[], pad = 0) =>
  Math.abs(p.x - x) < w / 2 + pad && Math.abs(p.z - z) < d / 2 + pad
export function segment(a: V, b: V, [x, z, w, d, h]: Solid, r = 0.05) {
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
    const fixed = (x: number, y: number, z: number, w: number, h: number, d: number) =>
      this.world.createCollider(
        R.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
          .setTranslation(x, y, z)
          .setFriction(0.62),
      )
    const [x, z, w, d] = bounds
    fixed(x, -0.25, z, w + 1, 0.5, d + 1)
    fixed(0, -2, 0, 180, 0.25, 180)
    for (const [x, z, w, d, h] of solids) fixed(x, h / 2, z, w, h, d)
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
  constrain(p: V, r = 0.4) {
    const [cx, cz, w, d] = this.bounds
    p.x = Math.max(cx - w / 2 + r, Math.min(cx + w / 2 - r, p.x))
    p.z = Math.max(cz - d / 2 + r, Math.min(cz + d / 2 - r, p.z))
    for (const box of this.solids)
      if (inside(p, box, r) && p.y < box[4]) {
        let [x, z, w, d] = box,
          dx = p.x - x,
          dz = p.z - z
        if (w / 2 - Math.abs(dx) < d / 2 - Math.abs(dz)) p.x = x + (Math.sign(dx) || 1) * (w / 2 + r)
        else p.z = z + (Math.sign(dz) || 1) * (d / 2 + r)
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
