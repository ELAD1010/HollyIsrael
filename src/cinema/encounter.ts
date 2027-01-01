import { Vector3 as V } from 'three'
import { seat, cast, movePath } from './seating'
import type { CinemaMission } from './mission'
import { isCup, type Snack } from './projectiles'

export type State =
  | 'SeatedIdle'
  | 'WatchMovie'
  | 'Laugh'
  | 'TalkLoudly'
  | 'UsePhone'
  | 'PrepareProjectile'
  | 'ThrowPopcorn'
  | 'ThrowCup'
  | 'ThrowBucket'
  | 'RequestSnacks'
  | 'ReceiveSnacks'
  | 'DuckBehindSeat'
  | 'MoveToAdjacentSeat'
  | 'TauntPlayer'
  | 'ReactToHit'
  | 'TemporarilyStunned'
  | 'Neutralized'
  | 'FollowUsher'
export class CinemaEnemyAI {
  pos: V
  hp: number
  max: number
  look: number
  name: string
  state: State = 'WatchMovie'
  timer = 0
  way: V[] = []
  snack?: Snack
  aim = new V()
  soaked = false
  constructor(public id: number) {
    const [name, hp, look, r, col] = cast[id]
    this.name = name
    this.hp = this.max = hp
    this.look = look
    this.pos = seat(r, col)
  }
  get center() {
    return this.pos
      .clone()
      .add(new V(0, (this.id === 7 ? 1.53 : 1.3) - (this.state === 'DuckBehindSeat' ? 0.52 : 0), 0))
  }
  set(state: State, timer: number, snack?: Snack) {
    this.state = state
    this.timer = timer
    this.snack = snack
  }
  update(dt: number) {
    if (this.way.length) {
      movePath(this.pos, this.way, dt * 2.75)
      if (!this.way.length && this.hp > 0) this.set('SeatedIdle', 0)
      return
    }
    if (this.timer > 0 && (this.timer -= dt) <= 0 && this.state !== 'PrepareProjectile')
      this.set(this.hp ? 'SeatedIdle' : 'Neutralized', 0)
  }
}
type Order = { foe: CinemaEnemyAI; kind: Snack; delay: number; special: boolean; fake: boolean; lane: number }
export class CinemaEncounterManager {
  queue: Order[] = []
  pending?: Order
  wait = 0.75
  round = 0
  lastDrink = 0
  phoneCooldown = 0
  phase = 1
  cycle = 0
  constructor(public m: CinemaMission) {}
  reset() {
    this.queue = []
    this.pending = undefined
    this.wait = 0.75
    this.round = 0
    this.lastDrink = 0
    this.phoneCooldown = 2.7
    this.cycle = 0
    for (const e of this.m.foes) if (e.hp) e.set('SeatedIdle', 0)
  }
  plan(foe: CinemaEnemyAI, kind: Snack, delay = 0.7, special = false, fake = false, lane = 0) {
    this.queue.push({ foe, kind, delay, special, fake, lane })
  }
  barrage(f: CinemaEnemyAI, n: number) {
    for (let i = 0; i < n; i++)
      this.plan(f, 'barrage', i ? 0.36 : 0.78, false, false, i === 1 ? 0.37 : i === 2 ? -0.37 : 0)
  }
  group() {
    const m = this.m,
      alive = m.targets
    if (!alive.length) return
    const photographer = m.foes[4]
    if (photographer.hp && photographer.timer <= 0 && this.phoneCooldown <= 0) {
      photographer.set('UsePhone', 2.15)
      m.flashTimer = 1.25
      this.phoneCooldown = 13
      this.wait = 2.18
      m.bark(['p3'])
      this.plan(photographer, 'bag', 0.54)
      return
    }
    const f = alive[this.round++ % alive.length]
    const supplier = m.foes[6]
    if (this.lastDrink > 4.8 || this.round % 3 === 0) {
      const a = m.foes[2].hp ? m.foes[2] : f
      if (supplier.hp && supplier !== a) {
        supplier.set('ReceiveSnacks', 0.7, 'large')
        a.set('RequestSnacks', 0.55)
        this.wait = 0.7
        m.bark(['p4'])
      }
      this.plan(a, supplier.hp ? 'large' : 'medium')
      return
    }
    switch (f.id) {
      case 0:
        this.plan(f, 'popcorn', 0.46)
        this.plan(f, 'popcorn', 0.48)
        break
      case 1:
        this.barrage(f, 3)
        break
      case 2:
        this.plan(f, this.round % 2 ? 'medium' : 'large')
        break
      case 3:
        this.plan(f, 'bucket', 1.03)
        break
      case 4:
        this.plan(f, 'bag')
        break
      case 5: {
        const dest = seat(9, f.pos.x < -3 ? -2 : -3)
        f.way = [f.pos.clone().add(new V(0, 0, -0.58)), dest.clone().add(new V(0, 0, -0.58)), dest]
        f.set('MoveToAdjacentSeat', 0)
        this.wait = 1.1
        this.plan(f, 'handful', 0.54)
        break
      }
      case 6:
        this.plan(f, 'small')
        break
    }
  }
  boss() {
    const b = this.m.boss,
      n = this.cycle++
    if (this.phase === 1) {
      if (n % 3 === 0) this.plan(b, 'large')
      if (n % 3 === 1) {
        b.set('DuckBehindSeat', 0.85)
        this.wait = 0.94
        this.plan(b, 'handful')
      }
      if (n % 3 === 2) {
        b.set('TauntPlayer', 0.85)
        this.wait = 0.95
        this.plan(b, 'large')
      }
    } else if (this.phase === 2) {
      if (n % 3 === 0) {
        this.plan(b, 'medium')
        this.plan(b, 'large', 0.7)
      }
      if (n % 3 === 1) {
        this.plan(b, 'bucket', 0.97)
        this.barrage(b, 3)
      }
      if (n % 3 === 2) {
        this.plan(b, 'large', 0.42, false, true)
        this.plan(b, 'large', 1.28)
      }
    } else {
      if (n % 2 === 0) {
        this.m.notice('קומבו משפחתי', 2.3)
        this.barrage(b, 3)
        this.plan(b, 'xl', 1.05, true)
      } else this.plan(b, 'large')
    }
  }
  tick(dt: number) {
    const m = this.m,
      p = m.player
    this.lastDrink += dt
    this.phoneCooldown -= dt
    if (this.pending) {
      const { foe: f, kind, special, fake } = this.pending
      if (f.state !== 'PrepareProjectile' || !f.hp) {
        this.pending = undefined
        return
      }
      if (f.timer > 0) return
      this.pending = undefined
      if (fake) {
        f.set('TauntPlayer', 0.3)
        m.notice('הטעיה!', 0.62)
        this.wait = 0.4
        return
      }
      m.incoming(f, kind, f.aim, special)
      f.set(isCup(kind) ? 'ThrowCup' : kind === 'bucket' ? 'ThrowBucket' : 'ThrowPopcorn', 0.35, kind)
      if (isCup(kind)) this.lastDrink = 0
      this.wait = this.queue.length
        ? 0.08
        : m.phase === 'battle'
          ? Math.max(0.46, 1.09 - this.round * 0.03)
          : 0.85
      return
    }
    this.wait -= dt
    if (this.wait > 0 || p.immunity > 0.15 || m.boss.way.length) return
    if (!this.queue.length) {
      if (m.shots.nearest) return
      if (m.phase === 'popcorn') this.plan(m.foes[0], 'popcorn', 0.95)
      if (m.phase === 'cola' && !m.held && !m.shots.flights.some((f) => f.from < 0)) {
        // A retrieved cup can neutralize the instructor before the first catch.
        const thrower = m.foes[2].hp ? m.foes[2] : m.targets[0]
        if (thrower) this.plan(thrower, 'medium', 0.95)
      }
      if (m.phase === 'battle') this.group()
      if (m.phase === 'boss') this.boss()
      if (this.wait > 0) return
    }
    const next = this.queue[0]
    if (!next) return
    const f = next.foe
    if (!f.hp) {
      this.queue.shift()
      return
    }
    if (f.way.length || f.timer > 0) return
    this.pending = this.queue.shift()
    f.set('PrepareProjectile', next.delay, next.kind)
    f.aim.copy(p.pos).add(new V(next.lane, 1.25, 0))
    m.fx('rustle', f.pos)
  }
}
