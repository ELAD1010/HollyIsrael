import { Vector3 as V } from 'three'
import { inside, Physics } from '../physics/world'
import { Fighter } from '../combat/fighter'
// Cached static occupancy grid. Direct line whenever possible, BFS at most four times a second.
export class Navigation {
  nodes: V[] = []
  adj: number[][] = []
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
  next(a: V, b: V) {
    const nearest = (p: V) => {
      let best = Infinity,
        k = 0
      this.nodes.forEach((n, i) => {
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
        if (via[n] === -1) {
          via[n] = queue[i]
          queue.push(n)
        }
    if (via[end] === -1) return b
    while (end !== start && this.world.cast(a, this.nodes[end], 0.43) < 1) end = via[end]
    return this.nodes[end]
  }
  steer(f: Fighter, target: V, speed: number) {
    if (this.world.cast(f.pos, target, 0.43) < 1) {
      f.state = 'AvoidObstacle'
      if (f.route <= 0 || !f.way || f.pos.distanceTo(f.way) < 0.2) {
        f.way = this.next(f.pos, target)
        f.route = 0.25
      }
      target = f.way
    }
    f.vel.subVectors(target, f.pos).setY(0).normalize().multiplyScalar(speed)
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
        if (!a.alive || !b.alive || Math.abs(a.pos.y - b.pos.y) > 1) continue
        const dx = a.pos.x - b.pos.x,
          dz = a.pos.z - b.pos.z,
          d = Math.hypot(dx, dz),
          width = 0.47 * (a.scale + b.scale)
        if (d >= width) continue
        const k = ((width - d) * 0.52) / (d || 1)
        a.pos.x += (dx || 0.001) * k
        a.pos.z += dz * k
        b.pos.x -= (dx || 0.001) * k
        b.pos.z -= dz * k
      }
  }
}
