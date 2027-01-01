import { Vector3 as V } from 'three'
import { angle, brake, type Command, type Fleet, type Vehicle } from './vehicle'

// A turn is a short, constant-curvature piece of the same bicycle motion used by Fleet.
// Keeping direction in the search state allows a three-point turn in a narrow street.
const stride = 1.6
const bend = Math.PI / 9 / stride
const turns = [0, bend, -bend, bend / 2, -bend / 2]
type Pose = { x: number; z: number; yaw: number }
type Node = Pose & { previous?: Node; gear: number; curvature: number; cost: number; priority: number }
type Barrier = { x: number; z: number; w: number; d: number; sin: number; cos: number; radius: number }

function barriers(fleet: Fleet, car: Vehicle) {
  const boxes: Barrier[] = fleet.walls.map(({ pos, shape, yaw, radius }) => {
    const { x: w, z: d } = shape.halfExtents
    return { x: pos.x, z: pos.z, w, d, cos: Math.cos(yaw), sin: Math.sin(yaw), radius }
  })
  for (const other of fleet.cars)
    if (other !== car && !other.hidden) {
      const w = other.size[0] / 2,
        d = other.size[1] / 2
      boxes.push({
        x: other.pos.x,
        z: other.pos.z,
        w,
        d,
        sin: Math.sin(other.yaw),
        cos: Math.cos(other.yaw),
        radius: Math.hypot(w, d),
      })
    }
  return boxes
}

// Separating axes of two oriented rectangles. A straight sweep is one longer rectangle.
function blocked(boxes: Barrier[], x: number, z: number, sin: number, cos: number, w: number, d: number) {
  const radius = Math.hypot(w, d)
  for (const b of boxes) {
    const dx = b.x - x,
      dz = b.z - z
    if (dx * dx + dz * dz > (radius + b.radius) ** 2) continue
    const a = Math.abs(cos * b.cos + sin * b.sin),
      t = Math.abs(sin * b.cos - cos * b.sin)
    if (
      Math.abs(dx * cos - dz * sin) > w + a * b.w + t * b.d ||
      Math.abs(dx * sin + dz * cos) > d + a * b.d + t * b.w
    )
      continue
    if (
      Math.abs(dx * b.cos - dz * b.sin) > b.w + a * w + t * d ||
      Math.abs(dx * b.sin + dz * b.cos) > b.d + a * d + t * w
    )
      continue
    return true
  }
  return false
}
function lane(boxes: Barrier[], c: Vehicle, q: Pose, p: V) {
  const sin = Math.sin(q.yaw),
    cos = Math.cos(q.yaw),
    dx = p.x - q.x,
    dz = p.z - q.z
  const ahead = dx * sin + dz * cos
  if (ahead < 6 || ahead > 21 || Math.abs(dx * cos - dz * sin) > 0.65) return false
  const reach = ahead + 0.48,
    back = c.size[1] / 2 - 0.025
  const offset = (reach - back) / 2
  return !blocked(
    boxes,
    q.x + sin * offset,
    q.z + cos * offset,
    sin,
    cos,
    c.size[0] / 2 + 0.09,
    (reach + back) / 2,
  )
}
function pose(car: Vehicle) {
  return { x: car.pos.x, z: car.pos.z, yaw: car.yaw }
}
export function clearCharge(fleet: Fleet, car: Vehicle, target: V) {
  return lane(barriers(fleet, car), car, pose(car), target)
}

class Search {
  boxes: Barrier[]
  open: Node[] = []
  costs = new Map<number, number>()
  count = 0
  constructor(
    private fleet: Fleet,
    private car: Vehicle,
    public goal: V,
  ) {
    this.boxes = barriers(fleet, car)
    this.open.push({ ...pose(car), gear: 0, cost: 0, priority: 0, curvature: 0 })
  }
  private expand(n: Node, gear: number, curvature: number) {
    const [cx, cz, w, d] = this.fleet.world.bounds
    const halfW = this.car.size[0] / 2,
      halfD = this.car.size[1] / 2
    let { x, z, yaw } = n
    // Sweep the bumper through the turn, including the overhang when reversing.
    for (let i = 0; i < 4; i++) {
      const step = (gear * stride) / 4
      yaw += (step * curvature) / 2
      x += Math.sin(yaw) * step
      z += Math.cos(yaw) * step
      yaw += (step * curvature) / 2
      if (Math.abs(x - cx) > w / 2 - 2.65 || Math.abs(z - cz) > d / 2 - 2.65) return
      const sin = Math.sin(yaw),
        cos = Math.cos(yaw)
      const pad = n.previous ? 0.115 : 0.045
      if (blocked(this.boxes, x, z, sin, cos, halfW + pad, halfD + pad)) return
      const dx = this.goal.x - x,
        dz = this.goal.z - z
      if (Math.abs(dx * cos - dz * sin) < halfW + 0.6 && Math.abs(dx * sin + dz * cos) < halfD + 0.6) return
    }
    const key =
      ((Math.round(x * 1.45) * 512 + Math.round(z * 1.45)) * 36 +
        (((Math.round((yaw * 18) / Math.PI) % 36) + 36) % 36)) *
        2 +
      (gear > 0 ? 1 : 0)
    const cost =
      n.cost +
      stride * (gear > 0 ? 1 : 1.24) +
      (n.gear && n.gear !== gear ? 3 : 0) +
      Math.abs(curvature - n.curvature)
    if (cost >= (this.costs.get(key) ?? Infinity)) return
    this.costs.set(key, cost)
    const dx = this.goal.x - x,
      dz = this.goal.z - z,
      range = Math.hypot(dx, dz)
    const error = Math.abs(angle(Math.atan2(dx, dz) - yaw))
    const priority = cost + 6 * error + Math.max(0, range - 13, 8 - range) * 1.65
    const next: Node = { x, z, yaw, gear, curvature, cost, priority, previous: n }
    // Descending priority, so the cheapest candidate is at the end.
    let lo = 0,
      hi = this.open.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (this.open[mid].priority > priority) lo = mid + 1
      else hi = mid
    }
    this.open.splice(lo, 0, next)
  }
  step() {
    if (!this.count && blocked(this.boxes, this.goal.x, this.goal.z, 0, 1, 0, 0)) return null
    // Bound work per simulation tick, especially when the player is behind a building.
    for (let i = 0; i < 42; i++) {
      let n = this.open.pop()
      if (!n || ++this.count > 2300) return null
      if (lane(this.boxes, this.car, n, this.goal)) {
        const route: Node[] = []
        while (n.previous) {
          route.unshift(n)
          n = n.previous
        }
        return route
      }
      for (const turn of turns) {
        this.expand(n, 1, turn)
        this.expand(n, -1, turn)
      }
    }
    return undefined
  }
}

export class Approach {
  private search?: Search
  private route: Node[] = []
  private remaining = 0
  private retry = 0
  private goal = new V()
  private age = 0
  reset() {
    this.route = []
    this.search = undefined
    this.remaining = 0
    this.age = 0
    this.retry = 0
  }
  drive(fleet: Fleet, c: Vehicle, target: V, dt: number) {
    this.age += dt
    const stop = () => fleet.drive(c, brake, dt)
    if (this.age > 0.9 && this.goal.distanceToSquared(target) > 25) this.reset()
    if (this.route.length && c.contains(target, 0.62)) {
      // Avoid pushing the player during a low-speed maneuver. Allow a retreat.
      const relative = c.relative(target)
      if (relative.z * this.route[0].gear > 0) this.reset()
    }
    if (!this.route.length) {
      if (c.speed || c.stun || (this.retry -= dt) > 0) {
        stop()
        return false
      }
      if (!this.search) {
        this.age = 0
        this.goal.copy(target)
        this.search = new Search(fleet, c, this.goal)
      }
      const path = this.search.step()
      if (path === undefined) {
        stop()
        return false
      }
      this.search = undefined
      if (path === null) {
        stop()
        this.retry = 0.42
        return false
      }
      if (!path.length) {
        stop()
        return clearCharge(fleet, c, target)
      }
      this.route = path
      this.remaining = stride
    }
    const next = this.route[0]
    if (c.speed * next.gear < 0) {
      stop()
      return false
    }
    const end = this.route.length === 1 || this.route[1].gear !== next.gear
    const limit = Math.min(4.8, end ? Math.sqrt(34 * this.remaining) : 4.8)
    const command: Command = {
      turn: 0,
      gas: Math.abs(c.speed) < limit ? next.gear : 0,
      stop: Math.abs(c.speed) > limit + 0.18,
      arc: { curvature: next.curvature, remaining: this.remaining },
    }
    const x = c.pos.x,
      z = c.pos.z
    fleet.drive(c, command, dt)
    const travel = Math.hypot(c.pos.x - x, c.pos.z - z)
    if (!travel && command.gas && !command.stop) {
      this.reset()
      this.retry = 0.18
      return false
    }
    this.remaining -= travel
    if (this.remaining < 0.001) {
      this.route.shift()
      this.remaining = stride
      // The next search starts from rest and rechecks the current target and nearby cars.
    }
    return false
  }
}
