import { Vector3 as V } from 'three'
import { inside, Physics, type Solid } from '../physics/world'
import { Fighter } from '../combat/fighter'
// Cached static occupancy grid. Direct line whenever possible, BFS at most four times a second.
export class Navigation {
  nodes: V[] = []
  adj: number[][] = []
  occupied: Uint8Array
  constructor(public world: Physics) {
    const [x, z, w, d] = world.bounds
    const index = new Map<string, number>()
    for (let i = 0; i < w; i++)
      for (let j = 0; j < d; j++) {
        const p = new V(x - w / 2 + i + 0.5, 0, z - d / 2 + j + 0.5)
        if (world.solids.some((s) => inside(p, s, 0.55))) continue
        index.set(i + ',' + j, this.nodes.length)
        this.nodes.push(p)
        this.adj.push([])
      }
    this.occupied = new Uint8Array(this.nodes.length)
    index.forEach((k, key) => {
      let [i, j] = key.split(',').map(Number)
      for (let [di, dj] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ]) {
        let n = index.get(i + di + ',' + (j + dj))
        if (n !== undefined) this.adj[k].push(n)
      }
    })
  }
  // Reuse the fixed sidewalk/road grid on vehicle entry and exit.
  obstacles(solids: Solid[]) {
    this.occupied.fill(0)
    for (const box of solids) {
      const radius = Math.hypot(box[2], box[3]) / 2 + 0.8
      this.nodes.forEach((p, i) => {
        if (Math.abs(p.x - box[0]) < radius && Math.abs(p.z - box[1]) < radius && inside(p, box, 0.55))
          this.occupied[i] = 1
      })
    }
  }
  next(a: V, b: V, clearance = 0.39) {
    const nearest = (p: V) => {
      let best = Infinity,
        k = 0
      this.nodes.forEach((n, i) => {
        if (this.occupied[i]) return
        let d = n.distanceToSquared(p)
        if (d < best) {
          k = i
          best = d
        }
      })
      return k
    }
    let start = nearest(a),
      end = nearest(b),
      queue = [start],
      via = new Int32Array(this.nodes.length).fill(-1)
    via[start] = start
    for (let i = 0; i < queue.length && via[end] === -1; i++)
      for (const n of this.adj[queue[i]])
        if (!this.occupied[n] && via[n] === -1) {
          via[n] = queue[i]
          queue.push(n)
        }
    if (via[end] === -1) return b
    while (end !== start && this.world.cast(a, this.nodes[end], clearance) < 1) end = via[end]
    return this.nodes[end]
  }
  steer(f: Fighter, target: V, speed: number) {
    // Start just inside the collision radius, so touching a wall does not
    // invalidate every path leading away from it.
    const clearance = Math.min(0.52, 0.42 * f.scale - 0.025)
    if (this.world.cast(f.pos, target, clearance) < 1) {
      f.state = 'AvoidObstacle'
      if (f.route <= 0 || !f.way || f.pos.distanceTo(f.way) < 0.2) {
        f.way = this.next(f.pos, target, clearance)
        f.route = 0.25
      }
      target = f.way
    } else f.way = undefined
    f.vel.subVectors(target, f.pos).setY(0)
    const distance = f.vel.length()
    if (distance < 0.035) {
      f.vel.setScalar(0)
      return
    }
    f.vel.setLength(Math.min(speed, distance * 12))
    f.face(Math.atan2(f.vel.x, f.vel.z), 0.18)
  }
}
export class CrowdManager {
  constructor(public limit = 2) {}
  slot(enemies: Fighter[]) {
    return (
      enemies.filter((e) => e.alive && (!!e.attack || ['wind', 'throw'].includes(e.action))).length <
      this.limit
    )
  }
  separate(actors: Fighter[]) {
    for (let i = 0; i < actors.length; i++)
      for (let j = 0; j < i; j++) {
        const a = actors[i],
          b = actors[j]
        if (a.seated || b.seated || !a.alive || !b.alive || Math.abs(a.pos.y - b.pos.y) > 1) continue
        const dx = a.pos.x - b.pos.x,
          dz = a.pos.z - b.pos.z,
          d = Math.hypot(dx, dz),
          width = 0.47 * (a.scale + b.scale)
        if (d >= width) continue
        const k = ((width - d) * 0.52) / (d || 1)
        // Let an escaping boss push through a player guarding the driver's door.
        const escaping = a.special === 'boss' && a.state === 'ApproachVehicle'
        if (escaping) {
          b.pos.x -= (dx || 0.001) * k * 2
          b.pos.z -= dz * k * 2
          continue
        }
        a.pos.x += (dx || 0.001) * k
        a.pos.z += dz * k
        b.pos.x -= (dx || 0.001) * k
        b.pos.z -= dz * k
      }
  }
}
