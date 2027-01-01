import { Vector3 as V, MathUtils as M } from 'three'
import { Fighter, dir, heading } from '../combat/fighter'
import type { Session } from '../levels/session'
import type { Controls } from '../core/input'
import { Prop, unreserve } from '../physics/props'
import { sidewalks } from '../levels/parking'
import { attacks, knifeRules } from '../weapons/registry'
import { angle, Fleet, brake, type Vehicle } from '../vehicles/vehicle'
import { Transfer, followSeats, seatFighter, input, seek, Chase } from '../vehicles/driving'
import { ParkingBay } from '../vehicles/parking'
import { EnemyVehicleController, drivingRules } from '../vehicles/enemy'
import { Dialogue } from './dialogue'
import { Phases } from './phases'
import { Movie, opening, argument, showdown, finale } from './parkingFilm'
import { snapshot, type Checkpoint } from './checkpoint'

export type PhaseId =
  | 'intro'
  | 'drive'
  | 'park'
  | 'argument'
  | 'duel'
  | 'arrival'
  | 'gang'
  | 'showdown'
  | 'boss'
  | 'chase'
  | 'rage'
  | 'victory'
export const bossRules = { duelHP: 105, retreatHP: 54, hp: 250, driveAt: 0.65, rageAt: 0.3 }
const P = Math.PI
export class ParkingMission {
  fleet: Fleet
  player: Vehicle
  black: Vehicle
  leaving: Vehicle
  arrivals: Vehicle[] = []
  boss: Fighter
  bay = new ParkingBay()
  camera = new Chase()
  phases: Phases<PhaseId>
  dialogue = new Dialogue()
  film = new Movie()
  time = 0
  departing = 0
  transfer?: Transfer
  transfers: Transfer[] = []
  attacker?: EnemyVehicleController
  cooldown = 0
  drivers = new Set<Fighter>()
  checkpoint?: Checkpoint
  resetCamera = true
  focusYaw = P
  notice = ''
  noticeTime = 0
  engineFailure = false
  phone = false
  ticket = false
  shades = false
  comboBeat = 0
  comboTime = 0
  slowed = 0
  disabled = new Set<Vehicle>()
  constructor(public s: Session) {
    const fleet = (this.fleet = new Fleet(s.world, s.fx, sidewalks))
    this.player = fleet.add('family', 3, 47)
    this.black = fleet.add('sport', 3, 54)
    this.leaving = fleet.add('hatch', 7, 0)
    this.player.engine = this.black.engine = true
    this.boss = s.spawn('brawler', new V())
    Object.assign(this.boss, {
      look: 7,
      scale: 1.02,
      special: 'boss',
      resist: 0.25,
      hp: bossRules.duelHP,
      max: bossRules.duelHP,
      minimumHP: bossRules.retreatHP,
    })
    seatFighter(s.hero, this.player, this.player.driver)
    seatFighter(this.boss, this.black, this.black.driver)
    const filmDone = () => this.film.done
    const fail = () => this.engineFailure
    this.phases = new Phases<PhaseId>(
      {
        intro: {
          objective: 'חולון, ישראל',
          cinematic: true,
          enter: () => this.film.play(opening(this)),
          complete: filmDone,
          next: 'drive',
        },
        drive: {
          objective: 'מצאו מקום חניה פנוי',
          enter: () => {
            this.player.place(3, 41, P)
            this.black.place(3, 48, P)
            this.resetCamera = true
          },
          complete: () => this.departing >= 4.7 && (this.leaving.pos.z < -5 || this.leaving.hidden),
          next: 'park',
          fail,
        },
        park: {
          objective: 'החנו את הרכב במסגרת הירוקה',
          enter: () => {
            this.flash('נמצאה חניה פנויה!')
            this.black.indicator = -1
            s.fx('horn', this.black.pos)
          },
          complete: () => this.mode === 'vehicle' && this.bay.detect(this.player, this.lastDt),
          next: 'argument',
          fail,
        },
        argument: {
          objective: 'מלחמת החניות',
          cinematic: true,
          checkpoint: true,
          enter: () => {
            this.player.engine = false
            this.player.indicator = 0
            this.film.play(argument(this))
          },
          complete: filmDone,
          next: 'duel',
        },
        duel: {
          objective: 'התגוננו מפני התוקף',
          enter: () => this.beginDuel(),
          checkpoint: true,
          complete: () => this.boss.hp <= bossRules.retreatHP,
          next: 'arrival',
        },
        arrival: {
          objective: 'החברים של שלומי בדרך',
          enter: () => this.callFriends(),
          checkpoint: true,
          tick: (dt) => this.arrive(dt),
          complete: () => this.phases.time > 7.4 && this.boss.seated && this.transfers.length === 0,
          next: 'gang',
        },
        gang: {
          objective: 'הביסו את החבורה',
          enter: () => {
            this.flash('החברים שלו הגיעו!')
            this.cooldown = 0.55
          },
          tick: (dt) => this.group(dt),
          complete: () => !this.friends.some((f) => f.alive),
          next: 'showdown',
        },
        showdown: {
          objective: 'שלומי חניה פרטית',
          cinematic: true,
          enter: () => {
            this.dialogue.line = ''
            this.film.play(showdown(this))
          },
          complete: filmDone,
          next: 'boss',
        },
        boss: {
          objective: 'הביסו את שלומי',
          enter: () => this.beginBoss(),
          checkpoint: true,
          tick: (dt) => this.bossFight(dt),
          complete: () => this.boss.hp <= bossRules.hp * bossRules.driveAt,
          next: 'chase',
        },
        chase: {
          objective: 'התחמקו מהרכב עד שיושבת',
          enter: () => this.startChase(),
          tick: (dt) => this.vehicleFight(dt),
          complete: () => !!this.attacker?.finished,
          next: 'rage',
        },
        rage: {
          objective: 'עצרו את שלומי אחת ולתמיד',
          enter: () => this.rage(),
          tick: (dt) => this.bossFight(dt),
          complete: () => !this.boss.alive && this.boss.died > 0.95,
          next: 'victory',
        },
        victory: {
          objective: 'שלומי הובס!',
          cinematic: true,
          enter: () => {
            this.flash('שלומי הובס!')
            this.film.play(finale(this))
          },
          tick: () => {
            if (this.film.done) {
              s.stats.score += s.level.reward + this.bay.accuracy * 10 + s.hero.hp * 10
              s.ended = 'win'
            }
          },
        },
      },
      (id) => {
        this.checkpoint = snapshot(this, id)
      },
      () => {
        s.ended = 'lost'
      },
    )
    this.phases.go('intro')
  }
  get phase() {
    return this.phases.current
  }
  get scene() {
    return this.phases.active.cinematic
  }
  get searching() {
    return this.phase === 'drive' || this.phase === 'park'
  }
  get mode() {
    return this.scene ? 'cinematic' : this.transfer ? 'transfer' : this.s.hero.seated ? 'vehicle' : 'foot'
  }
  get friends() {
    return this.s.enemies.filter((f) => f !== this.boss)
  }
  get objective() {
    return this.phases.active.objective
  }
  get canEnter() {
    return (
      this.searching &&
      !this.transfer &&
      !this.s.hero.seated &&
      this.s.hero.pos.distanceTo(this.player.seatPoint(this.player.driver, true)) < 2.55
    )
  }
  flash(msg: string, duration = 2.3) {
    this.notice = msg
    this.noticeTime = duration
  }
  lastDt = 0
  before(dt: number, keys: Controls) {
    this.lastDt = dt
    this.time += dt
    this.dialogue.tick(dt)
    this.noticeTime -= dt
    if (this.noticeTime <= 0) this.notice = ''
    if (this.scene) {
      if (keys.pressed('jump') || keys.pressed('skip')) this.skip()
      else this.movie(dt)
      return false
    }
    if (this.searching) {
      this.search(dt, keys)
      if (this.mode !== 'foot') {
        this.s.stats.time += dt
        this.s.physics(dt)
        this.after(dt)
        return false
      }
    }
    if (this.phase === 'arrival') {
      const skip = keys.pressed('jump') || keys.pressed('skip')
      for (let i = 0; i < (skip ? 1200 : 1) && this.phase === 'arrival'; i++) {
        const frame = skip ? 1 / 60 : dt
        this.s.stats.time += frame
        this.s.panic += frame
        this.s.physics(frame)
        this.after(frame)
      }
      return false
    }
    return true
  }
  movie(dt: number) {
    this.film.tick(dt)
    if (this.phase === 'showdown') for (const f of this.friends) if (!f.alive) f.tick(dt)
    for (const c of this.fleet.cars) {
      c.animate(dt, 0)
      followSeats(c)
    }
    this.phases.tick(dt)
  }
  skip() {
    const phase = this.phase
    for (let i = 0; i < 1800 && this.phase === phase && !this.s.ended; i++) {
      this.dialogue.tick(1 / 60)
      this.movie(1 / 60)
    }
    this.dialogue.line = ''
  }
  search(dt: number, keys: Controls) {
    const c = this.player,
      f = this.s.hero,
      b = this.black,
      r = this.leaving
    if (this.transfer) {
      if (this.transfer.tick(dt)) {
        c.engine = f.seated
        this.transfer = undefined
        this.resetCamera = true
        this.focusYaw = c.yaw
        if (c.engine) this.s.fx('ignition', c.pos)
      }
    } else if (keys.pressed('use')) {
      if (f.seated && Math.abs(c.speed) > 0.4) this.flash('עצרו לפני היציאה')
      else if (f.seated || this.canEnter) {
        f.held?.release()
        this.transfer = new Transfer(this.fleet, f, c, c.driver, !f.seated)
        c.engine = false
      }
    }
    if (keys.pressed('horn') && f.seated) this.s.fx('horn', c.pos)
    const command = this.mode === 'vehicle' ? input(keys) : brake
    // Yield to the hatchback on the straight approach. Turning, reversing or
    // leaving the approach lane gives control back immediately.
    if (
      this.phase === 'drive' &&
      this.departing > 0 &&
      command.gas > 0 &&
      !command.turn &&
      c.pos.z > 8 &&
      c.pos.x > 0 &&
      Math.cos(c.yaw) < -0.86 &&
      c.pos.z - 13.35 <= Math.max(0, c.speed) ** 2 / 44
    )
      command.stop = true
    if (this.phase === 'park' && this.mode === 'vehicle' && c.pos.x > 4.74 && Math.abs(c.pos.z) < 13) {
      // A little steering return in the marked bay, with full manual override.
      const delta = angle(P - c.yaw)
      if (!command.turn && Math.abs(delta) < 1.1) {
        const align = delta + Math.sign(c.speed) * M.clamp((c.pos.x - 7) * 0.43, -0.47, 0.47)
        command.turn = M.clamp(align * 2.5 * Math.sign(c.speed), -1, 1)
      }
      if (command.gas > 0 && c.speed > 5) command.gas = 0
    }
    this.fleet.drive(c, command, dt)
    if (!c.hp) this.engineFailure = true
    if (this.phase === 'park') c.indicator = -1
    if (this.departing || c.pos.z < 32) {
      this.departing += dt
      const t = this.departing
      r.engine = !r.hidden
      r.indicator = 1
      if (t < 1.3) {
        this.fleet.drive(r, { gas: t < 0.57 ? -1 : 0, turn: 0, stop: t >= 0.57 }, dt)
        r.reverse = true
      } else if (!r.hidden && r.pos.z > -48 && t < 14) {
        this.fleet.drive(r, seek(r, r.pos.z > -10 ? new V(2.2, 0, -14) : new V(2.2, 0, -50), 9, dt), dt)
      } else if (!r.hidden) {
        r.engine = false
        r.hidden = true
        r.body.setEnabled(false)
      }
    }
    const follow = new V(2.35, 0, Math.max(9, c.pos.z + 7.45))
    this.fleet.drive(b, b.pos.z > follow.z + 0.38 ? seek(b, follow, 8, dt) : brake, dt)
    followSeats(c)
    followSeats(b)
  }
  giveKnife(f: Fighter) {
    if (f.held?.kind === 'knife') return
    f.held?.release()
    const blade = new Prop(this.s.world, 'knife', f.pos.x, f.pos.z)
    this.s.props.push(blade)
    blade.reserve(f)
    blade.attach(f)
  }
  stand(f: Fighter, pos: V, yaw: number) {
    f.seated = false
    f.body.setEnabled(true)
    f.pos.copy(pos)
    f.yaw = yaw
    f.action = ''
    f.attack = undefined
    f.motion = 'guard'
    f.gait = ''
    f.force.setScalar(0)
    f.vel.setScalar(0)
    f.block = false
    f.knock = f.blind = f.cool = f.shield = 0
    f.vertical = 0
    unreserve(f)
    f.body.setTranslation(pos.clone().setY(0.93), true)
  }
  beginDuel() {
    const p = this.s.hero,
      b = this.boss
    this.leaving.hidden = true
    this.leaving.engine = false
    this.leaving.body.setEnabled(false)
    this.black.engine = false
    this.black.indicator = 0
    this.stand(p, new V(2.24, 0, 0.5), -P / 2)
    this.stand(b, new V(-1.8, 0, 0.5), P / 2)
    this.giveKnife(b)
    this.phone = false
    this.dialogue.line = ''
    this.resetView()
    this.navigation()
  }
  resetView() {
    this.focusYaw = heading(this.s.hero.pos, this.boss.pos)
    this.resetCamera = true
  }
  parked = new Set<Vehicle>()
  navigation() {
    this.parked.clear()
    const w = this.s.world
    w.solids.length = this.s.level.solids.length
    for (const c of this.fleet.cars) {
      if (c.hidden || (c === this.attacker?.car && !this.attacker.finished && this.attacker.actor.seated))
        continue
      this.parked.add(c)
      w.solids.push([c.pos.x, c.pos.z, ...c.size, c.yaw])
    }
    this.s.nav.obstacles(w.solids.slice(this.s.level.solids.length))
    for (const f of this.s.actors) {
      f.route = 0
      f.way = undefined
    }
  }
  callFriends() {
    const { s, boss: b } = this
    this.dialogue.say('שלומי', 'חכו חכו, הנה החברים שלי מגיעים!', 3.6)
    b.held?.release()
    b.action = ''
    b.attack = undefined
    b.motion = 'taunt'
    b.gait = ''
    b.block = false
    s.hero.held?.release()
    this.stand(s.hero, s.hero.pos.clone().setY(0), heading(s.hero.pos, b.pos))
    this.stand(b, b.pos.clone().setY(0), heading(b.pos, s.hero.pos))
    b.motion = 'taunt'
    s.hero.hp = Math.min(100, s.hero.hp + 24)
    s.fx('horn', this.black.pos)
    s.fx('rev', b.pos)
    this.arrivals = [this.fleet.add('cross', -34, -14, P / 2), this.fleet.add('hatch', 34, 15.6, -P / 2)]
    for (const [i, c] of this.arrivals.entries()) {
      c.engine = true
      for (let j = 0; j < 3; j++) {
        const f = s.spawn('brawler', c.pos.clone())
        f.special = j === 0 ? 'driver' : j === 1 || i === 0 ? 'knife' : ''
        f.look = [3, 4, 9, 10, 11, 2][i * 3 + j]
        f.hp = f.max = f.special === 'knife' ? 48 : 52
        seatFighter(f, c, c.passengers[j])
      }
    }
    const a = s.spawn('brawler', new V(34, 0, -14)),
      h = s.spawn('heavy', new V(30, 0, -15.6))
    a.look = 1
    h.look = 6
    this.navigation()
  }
  arrive(dt: number) {
    const t = this.phases.time
    const b = this.boss,
      goal = this.black.seatPoint(this.black.passengers[1], true)
    if (t > 1 && !b.seated) {
      b.motion = 'run'
      b.lastPos.copy(b.pos)
      b.route -= dt
      this.s.nav.steer(b, goal, 5.8)
      b.pos.addScaledVector(b.vel, dt)
      this.s.world.constrain(b.pos, 0.42 * b.scale, b.lastPos)
      b.trackSteps(dt, this.s.fx)
      if (b.pos.distanceTo(goal) < 0.26)
        this.transfers.push(new Transfer(this.fleet, b, this.black, this.black.passengers[1], true))
    }
    this.black.animate(dt, 0)
    for (const [i, c] of this.arrivals.entries()) {
      const goal = new V(i ? 4 : -4, 0, c.pos.z)
      const arrived = t > 4.8 || Math.abs(c.pos.x) < 4.48
      this.fleet.drive(c, arrived ? brake : seek(c, goal, 10, dt), dt)
      followSeats(c)
      if (arrived && Math.abs(c.speed) < 0.1 && c.engine) {
        c.engine = false
        this.s.fx('door', c.pos)
        for (const seat of c.passengers)
          if (seat.occupant) this.transfers.push(new Transfer(this.fleet, seat.occupant, c, seat, false))
      }
    }
    if (t <= 7.4)
      for (const f of this.friends.slice(-2)) {
        f.yaw = -P / 2
        f.lastPos.copy(f.pos)
        f.vel.set(-2.75, 0, 0)
        f.pos.addScaledVector(f.vel, dt)
        f.motion = 'run'
        f.trackSteps(dt, this.s.fx)
      }
    this.transfers = this.transfers.filter((v) => !v.tick(dt))
    if (t > 5.15)
      for (const f of this.friends)
        if (!f.seated && f.special === 'knife' && !f.held) {
          this.giveKnife(f)
          f.resist = knifeRules.resist
          f.motion = 'knife'
        }
    if (t > 7.4 && !this.transfers.length && b.seated) {
      this.navigation()
      this.focusYaw = P
      this.resetCamera = true
      this.s.supplies()
    }
  }
  group(dt: number) {
    this.dialogue.bark('החבר׳ה')
    this.cooldown -= dt
    if (this.attacker?.finished) {
      this.attacker = undefined
      this.cooldown = drivingRules.cooldown
      this.navigation()
    }
    if (!this.attacker && this.cooldown <= 0) {
      const f = this.friends.find(
        (f) =>
          f.special === 'driver' &&
          f.alive &&
          f.blind <= 0 &&
          !f.action &&
          !this.drivers.has(f) &&
          this.arrivals.some((c) => c.hp && f.pos.distanceTo(c.pos) < 16) &&
          f.pos.distanceTo(this.s.hero.pos) > 3.5,
      )
      if (f) {
        this.drivers.add(f)
        this.attacker = new EnemyVehicleController(
          f,
          this.fleet,
          this.arrivals.filter((c) => c.hp && c.pos.distanceTo(f.pos) < 16),
        )
        this.dialogue.say('החבר׳ה', 'עזוב, אני מביא את האוטו!')
      }
    }
    this.vehicleFight(dt)
  }
  vehicleFight(dt: number) {
    const ai = this.attacker
    if (!ai) return
    const state = ai.state
    ai.tick(this.s, dt)
    if (ai.car && ['ApproachVehicle', 'OpenVehicleDoor', 'EnterVehicle'].includes(ai.state))
      ai.car.animate(dt, 0)
    if (ai.car) followSeats(ai.car)
    if (state !== ai.state && (ai.state === 'StartEngine' || ai.finished)) this.navigation()
    ai.collide(this.s)
  }
  beginBoss() {
    const { s, boss: b } = this
    this.attacker = undefined
    this.black.passengers[1].occupant = undefined
    for (const f of this.friends) {
      f.held?.release()
      unreserve(f)
      s.world.world.removeRigidBody(f.body)
    }
    for (const c of this.arrivals) {
      c.engine = c.flash = false
      c.speed = 0
      for (const seat of c.passengers) {
        seat.occupant = seat.reserved = undefined
        seat.open = false
      }
    }
    s.actors.length = 2
    this.black.hp = 200
    s.hero.held?.release()
    this.stand(s.hero, s.hero.pos.clone().setY(0), heading(s.hero.pos, b.pos))
    this.stand(b, b.pos.clone(), heading(b.pos, s.hero.pos))
    b.hp = b.max = bossRules.hp
    b.minimumHP = b.max * bossRules.driveAt
    b.speed = 4.35
    b.resist = 0.34
    this.giveKnife(b)
    s.supplies()
    s.hero.hp = Math.max(76, s.hero.hp)
    s.hero.stamina = 100
    this.resetView()
    this.navigation()
    this.flash('שלומי חניה פרטית')
  }
  bossFight(dt: number) {
    const b = this.boss,
      p = this.s.hero,
      t = this.phases.time
    if (!b.alive) return
    this.dialogue.bark(Math.random() < 0.72 ? 'שלומי' : 'אתם')
    this.comboTime -= dt
    if (b.action || b.blind > 0) return
    if (this.phase === 'rage' && t < 1.4) return
    const d = p.pos.distanceTo(b.pos)
    if (d < 3 && this.comboTime <= 0) {
      this.comboTime = this.phase === 'rage' ? 3.2 : 4.6
      const beat = this.comboBeat++ % 4
      if (beat === 0 && this.phase === 'boss') {
        b.block = true
        b.act('block', 0.55)
        b.block = true
        b.vel.setScalar(0)
      } else if (beat === 1) {
        b.act('dodge', 0.38)
        b.dodgeSide = 1
        b.vel.copy(dir(b.yaw - P / 2)).multiplyScalar(5.7)
      } else if (beat === 2) b.act('taunt', 0.53)
      else {
        b.swing({ ...attacks.smash, recovery: this.phase === 'rage' ? 1.29 : 0.76 })
        b.cool = b.duration + 0.4
      }
    } else if (d < 2.1 && b.cool < 0.85 && b.cool > 0.62 && b.choice % 2 === 1) {
      b.choice++
      b.swing({ ...attacks.jab, windup: 0.26 })
      b.cool = 1.38
    }
  }
  startChase() {
    const b = this.boss
    b.held?.release()
    b.action = ''
    b.attack = undefined
    b.blind = b.knock = 0
    b.shield = 10
    b.block = false
    b.force.setScalar(0)
    this.flash('שלומי איבד את זה!')
    this.attacker = new EnemyVehicleController(b, this.fleet, [this.black], true)
  }
  rage() {
    const b = this.boss
    this.attacker = undefined
    this.navigation()
    b.hp = bossRules.hp * bossRules.rageAt
    b.minimumHP = 0
    b.speed = 5.65
    b.resist = 0.43
    b.look = 8
    b.act('glasses', 1.31)
    this.shades = true
    this.dialogue.say('שלומי', 'בגלל חניה!!!')
    this.comboTime = 1.5
  }
  controls(f: Fighter) {
    if (this.attacker?.actor === f && !this.attacker.finished) return true
    if (f.special === 'boss') {
      if (f.action === 'dodge') return true
      if (f.action === 'block') {
        f.block = true
        return true
      }
      f.block = false
    }
    return false
  }
  separate(f: Fighter) {
    const r = 0.42 * f.scale
    if (!this.searching) {
      f.pos.x = M.clamp(f.pos.x, -35, 35)
      f.pos.z = M.clamp(f.pos.z, -23, 23)
    }
    this.s.world.constrain(f.pos, r, f.lastPos)
    for (const c of this.fleet.cars) {
      if (this.parked.has(c) || c.hidden) continue
      if (c === this.attacker?.car && this.attacker.danger && f.invulnerable) continue
      this.fleet.separate(c, f.pos, r)
    }
    if (!Number.isFinite(f.pos.lengthSq())) f.pos.set(0, 0, 1)
  }
  after(dt: number) {
    if (!this.s.hero.alive) return
    for (const c of this.fleet.cars) {
      if (!c.hp && !this.disabled.has(c)) {
        this.disabled.add(c)
        this.s.stats.disabled++
      }
      if (!c.hidden && Math.abs(c.speed) > 3)
        for (const o of this.s.props) {
          if (o.owner || !o.hp || !c.contains(o.pos, 0.21) || o.air < 0) continue
          o.body.setLinvel(
            { x: c.speed * Math.sin(c.yaw) + Math.random() * 4 - 2, y: 3.5, z: c.speed * Math.cos(c.yaw) },
            true,
          )
          o.body.setAngvel({ x: 5, y: 1, z: 3 }, true)
          if (!o.source) {
            o.hp--
            if (!o.hp) o.body.setEnabled(false)
            o.air = -0.8
          }
          this.s.fx('clack', o.pos)
        }
    }
    for (const o of this.s.props) if (o.air < 0) o.air = Math.min(0, o.air + dt)
    this.phases.tick(dt)
  }
}
