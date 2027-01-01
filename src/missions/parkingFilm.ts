import { Vector3 as V, MathUtils as M } from 'three'
import { heading, type Fighter } from '../combat/fighter'
import type { ParkingMission } from './parkingMission'
import { Transfer } from '../vehicles/driving'
import type { Point } from '../levels/definition'
type Shot = {
  seconds: number
  title?: string
  start?: () => void
  frame: (u: number, dt: number, time: number) => void
}
const point = (p: V | Point) => (p instanceof V ? p : new V(...p))
export class Movie {
  shots: Shot[] = []
  eye = new V()
  aim = new V()
  fov = 50
  fade = 0
  index = 0
  time = 0
  get done() {
    return this.index >= this.shots.length
  }
  get title() {
    return this.shots[this.index]?.title ?? ''
  }
  play(shots: Shot[]) {
    this.index = 0
    this.time = 0
    this.shots = shots
    this.fade = 0
  }
  view(eye: V | Point, aim: V | Point, fov = 50) {
    this.eye.copy(point(eye))
    this.aim.copy(point(aim))
    this.fov = fov
  }
  tick(dt: number) {
    const shot = this.shots[this.index]
    if (!shot) return
    if (!this.time) shot.start?.()
    this.time += dt
    const u = M.smoothstep(this.time, 0, shot.seconds)
    shot.frame(u, dt, this.time)
    if (this.time >= shot.seconds - 1e-7) {
      this.index++
      this.time = 0
    }
  }
}
function walk(f: Fighter, to: V, u: number, start: V) {
  f.motion = 'walk'
  f.gait = 'walk'
  f.yaw = heading(start, to)
  f.pos.lerpVectors(start, to, u)
  f.stepPhase = (start.distanceTo(f.pos) / 1.64) % 1
  if (u >= 1) {
    f.motion = 'guard'
    f.gait = ''
  }
}
export function opening(m: ParkingMission): Shot[] {
  const { film: v, player: c, black: b } = m
  const road = (u: number) => {
    c.place(3, 47 - 6 * u, Math.PI)
    b.place(3, 54 - 6 * u, Math.PI)
    c.spin = b.spin = 16 * u
  }
  return [
    {
      seconds: 3.4,
      title: 'חולון, ישראל',
      frame: (u) => {
        road(0.2 * u)
        v.view([8 - u * 6, 34 - u * 21, 50 - u * 19], [0, 3, 4], 62)
      },
    },
    {
      seconds: 2.9,
      title: 'המרכז המסחרי',
      frame: (u) => {
        road(0.2 + 0.2 * u)
        v.view([-4, 2 + u, 18 - 8 * u], [6, 1, 1], 56)
        m.leaving.braking = true
      },
    },
    {
      seconds: 3.7,
      start: () => m.dialogue.say('אתם', 'כבר עשרים דקות אני מסתובב פה... מה ביקשתי, חניה?', 3.6),
      frame: (u) => {
        road(0.4 + 0.22 * u)
        v.view(c.local(0.94 - u * 0.56, 2.29, 1.43), c.local(0.42, 0.19, 1.13), 33)
        m.s.hero.steering = Math.sin(u * 7) * 0.45
      },
    },
    {
      seconds: 2.5,
      start: () => m.s.fx('horn', b.pos),
      frame: (u) => {
        road(0.62 + 0.18 * u)
        v.view(b.local(1.91 - u * 1.43, 3.72 - u * 1.47, 1.46), b.local(0.42, 0.2, 1.13), 43)
      },
    },
    {
      seconds: 2.5,
      title: 'מלחמת החניות',
      frame: (u) => {
        road(0.8 + 0.2 * u)
        v.view(c.local(-4 + 4 * u, -4 - u * 4, 4.7 - u * 0.81), c.local(0, 2.7, 1.35), 58)
      },
    },
  ]
}
export function argument(m: ParkingMission): Shot[] {
  const { s, film: v, player: c, black: b, boss: f, dialogue: d } = m,
    p = s.hero
  let exit: Transfer,
    from = new V(),
    other = new V()
  const across = (u: number, who: Fighter) =>
    v.view([who.pos.x + (who === p ? -3 : 3), 1.61, who.pos.z + 1.5 - u], who.pos.clone().setY(1.42), 41)
  return [
    {
      seconds: 3.2,
      start: () => {
        exit = new Transfer(m.fleet, p, c, c.driver, false)
      },
      frame: (u, dt, t) => {
        if (t < 1.14 && p.seated) exit.tick(dt)
        v.view(c.local(5.6, 3 - u * 4, 2.27), c.local(0.57, 0, 1), 48)
      },
    },
    {
      seconds: 2.4,
      start: () => {
        m.s.fx('horn', b.pos)
        from = b.pos.clone()
        other = p.pos.clone()
      },
      frame: (u, dt, t) => {
        if (t >= 1.2 && t - dt < 1.2) s.fx('horn', b.pos)
        const z = Math.max(9, from.z)
        b.place(2.3, M.lerp(z, 9.3, u), Math.PI)
        b.braking = true
        walk(p, new V(2, 0, 0.5), u, other)
        v.view([-0.9, 2.2, 5.6 + u], b.local(0.14, 0, 1), 53)
      },
    },
    {
      seconds: 4.6,
      start: () => {
        b.engine = false
        exit = new Transfer(m.fleet, f, b, b.driver, false)
        p.yaw = -Math.PI / 2
        from = exit.end.clone()
      },
      frame: (u, dt, t) => {
        if (f.seated) exit.tick(dt)
        else if (t < 3.53) walk(f, new V(-1.8, 0, 0.5), M.smoothstep(t, 1.1, 3.5), from)
        else {
          f.yaw = Math.PI / 2
          f.gait = ''
          f.motion = 'taunt'
        }
        if (t >= 2.06 && t - dt < 2.06) d.say('שלומי', 'אח שלי, מה אתה עושה?! זאת החניה שלי!', 2.5)
        v.view(f.pos.clone().add(new V(-4 + 6 * u, 1.83, -2.7)), f.pos.clone().setY(1.25), 48)
      },
    },
    {
      seconds: 2.75,
      start: () => d.say('אתם', 'מה זאת אומרת שלך? יש עליה את השם שלך בטאבו?', 2.73),
      frame: (u) => across(u, p),
    },
    {
      seconds: 2.65,
      start: () => {
        m.giveKnife(f)
        f.motion = 'knife'
        s.fx('equip', f.pos)
        d.say('שלומי', 'אתה יודע עם מי אתה מתעסק בכלל?!', 2.6)
      },
      frame: (u) => across(u, f),
    },
    {
      seconds: 2.12,
      start: () => d.say('אתם', 'וואלה, רק רציתי לקנות חלב.', 2.1),
      frame: (u) => across(u, p),
    },
    {
      seconds: 3.57,
      start: () => {
        m.phone = true
        f.motion = 'phone'
        d.say('שלומי', 'איפה אתם? בואו מהר למרכז, יש פה אחד שעושה בעיות!', 3.54)
      },
      frame: (u) => across(u, f),
    },
    {
      seconds: 1.68,
      start: () => {
        m.phone = false
        f.motion = 'knife'
        p.motion = 'guard'
      },
      frame: (u) => {
        p.pos.x = 2 + 0.24 * u
        v.view([3.5 + u * 4, 1.76 + 1.4 * u, 4 - 3.5 * u], [0.5 + 1.5 * u, 1.22, 0.5], 50 + 10 * u)
      },
    },
  ]
}
export function showdown(m: ParkingMission): Shot[] {
  const { s, black: c, film: v, boss: f } = m
  const passenger = c.passengers[1]
  const exit = new Transfer(m.fleet, f, c, passenger, false)
  const goal = c.local(-1.79, 3.44)
  s.hero.action = ''
  s.hero.motion = 'guard'
  s.hero.gait = ''
  return [
    {
      seconds: 2.75,
      title: 'שלומי חניה פרטית',
      frame: (u, dt, t) => {
        if (f.seated) exit.tick(dt)
        else {
          walk(f, goal, M.smoothstep(t, 1.09, 2.57), exit.end)
          for (const other of m.fleet.cars) m.fleet.separate(other, f.pos)
          if (t >= 2.57) f.yaw = heading(f.pos, s.hero.pos)
        }
        v.view(c.local(-5.85 + u * 1.55, 3.57 + u * 2.44, 1.76), f.pos.clone().setY(1.15), 49)
      },
    },
  ]
}
export function finale(m: ParkingMission): Shot[] {
  const { film: v, s, player: c, dialogue: d } = m,
    p = s.hero
  const end = c.local(1.38, 1.12)
  const start = p.pos.clone()
  const route: V[] = [start]
  const cursor = start.clone()
  for (let i = 0; i < 25 && cursor.distanceTo(end) > 0.65; i++) {
    const next = s.nav.next(cursor, end)
    if (next.distanceTo(cursor) < 0.08) break
    route.push(next.clone())
    cursor.copy(next)
  }
  route.push(end)
  const length = route.slice(1).reduce((sum, q, i) => sum + q.distanceTo(route[i]), 0)
  p.held?.release()
  p.action = ''
  p.attack = undefined
  p.motion = 'guard'
  p.gait = ''
  m.ticket = true
  return [
    {
      seconds: 2.4,
      title: 'שלומי הובס!',
      frame: (u) => {
        v.view(start.clone().add(new V(4 + u * 4, 5 + u * 5, 6)), start, 59)
      },
    },
    {
      seconds: Math.max(3.8, length / 3),
      start: () => d.say('אתם', 'סוף סוף אפשר ללכת לקנות חלב.', 3.2),
      frame: (u) => {
        let dist = length * u
        for (let i = 1; i < route.length; i++) {
          const n = route[i - 1].distanceTo(route[i])
          if (dist <= n || i === route.length - 1) {
            walk(p, route[i], Math.min(1, dist / Math.max(0.001, n)), route[i - 1])
            break
          }
          dist -= n
        }
        v.view(p.pos.clone().add(new V(-3, 3.68, 4.2)), p.pos.clone().setY(1), 55)
      },
    },
    {
      seconds: 2.85,
      start: () => {
        p.pos.copy(end)
        p.yaw = heading(end, c.pos)
        p.gait = ''
        p.motion = 'idle'
      },
      frame: (u) => {
        v.view(c.local(1.42 - u * 0.82, 3.2 - u * 1.49, 2.89 - u * 1.42), c.local(0.49, 1, 1.12), 43)
      },
    },
    {
      seconds: 3.2,
      start: () => {
        m.ticket = false
        p.motion = 'ticket'
        p.yaw = Math.PI - 0.54
        d.say('אתם', 'מה?! מאתיים חמישים שקל?!', 3.1)
      },
      frame: (u) =>
        v.view(
          p.pos.clone().add(new V(1.23 - u * 0.45, 1.93, -2.24 + u * 0.37)),
          p.pos.clone().setY(1.47),
          44,
        ),
    },
    {
      seconds: 3.1,
      title: 'מלחמת החניות',
      frame: (u) => {
        v.view([6, 2, 1 - 3 * u], [8.87, 2, -5.22], 37)
        v.fade = M.smoothstep(u, 0.82, 1)
      },
    },
  ]
}
