import { Vector3 as V } from 'three'
import { dir, heading, type Fighter, type VehicleState } from '../combat/fighter'
import type { Session } from '../levels/session'
import { Approach, clearCharge } from './route'
import { brake, type Fleet, type Vehicle } from './vehicle'
import { Transfer } from './driving'

export const drivingRules = {
  warning: 1.85,
  cooldown: 5.5,
  missRecovery: 1.65,
  minor: 10,
  moderate: 25,
  heavy: 45,
  special: 60,
  maxBossRuns: 4,
}
export function impactDamage(speed: number, boss = false) {
  return boss
    ? drivingRules.special
    : speed < 5
      ? drivingRules.minor
      : speed < 10
        ? drivingRules.moderate
        : drivingRules.heavy
}

export class EnemyVehicleController {
  state: VehicleState = 'SearchForVehicle'
  time = 0
  total = 0
  runs = 0
  victims = new Set<number>()
  target = new V()
  origin = new V()
  transfer?: Transfer
  car?: Vehicle
  hit = false
  finished = false
  approach = new Approach()
  constructor(
    readonly actor: Fighter,
    readonly fleet: Fleet,
    readonly eligible: Vehicle[],
    readonly boss = false,
  ) {}
  get danger() {
    return this.state === 'PrepareVehicleAttack' || this.state === 'VehicleAttack'
  }
  change(state: VehicleState) {
    this.actor.state = this.state = state
    this.time = 0
  }
  available() {
    const f = this.actor
    return this.eligible
      .filter((c) => !c.hidden && c.hp > 0 && !c.driver.occupant && !c.driver.reserved)
      .sort((a, b) => a.pos.distanceToSquared(f.pos) - b.pos.distanceToSquared(f.pos))
  }
  end() {
    const c = this.car
    if (c) {
      c.flash = false
      c.engine = false
      c.driver.open = false
      c.driver.reserved = undefined
    }
    this.change('ReturnToCombat')
    this.finished = true
  }
  tick(s: Session, dt: number) {
    const f = this.actor,
      p = s.hero
    this.time += dt
    this.total += dt
    if (!f.alive) {
      this.end()
      return
    }
    if (this.state === 'SearchForVehicle') {
      this.car = this.available()[0]
      if (!this.car) {
        this.end()
        return
      }
      this.change('ReserveVehicle')
      return
    }
    const c = this.car!
    const seat = c.driver
    const drive = (gas = 0, turn = 0, stop = false) => this.fleet.drive(c, { gas, turn, stop }, dt)
    if (this.state === 'ReserveVehicle') {
      if (!seat.reserve(f)) {
        this.car = undefined
        this.end()
        return
      }
      f.held?.release()
      this.change('ApproachVehicle')
      return
    }
    if (!f.seated) {
      f.vel.setScalar(0)
      if ((f.action || f.blind > 0) && !this.boss) {
        this.end()
        return
      }
      if (this.boss) f.shield = 0.5
    }
    if (seat.occupant === f && (!c.hp || this.total > 43) && this.state !== 'ExitVehicle') {
      if (this.boss && c.hp > 0) c.damage(c.hp, s.fx)
      c.speed = 0
      c.engine = false
      c.flash = false
      this.transfer = new Transfer(this.fleet, f, c, seat, false)
      this.change('ExitVehicle')
    }

    switch (this.state) {
      case 'ApproachVehicle': {
        const door = c.seatPoint(seat, true)

        // Debris or a second parked hull can block the point next to the door.
        // Approach from the hinge or handle in that case, still on the driver's side.
        if (this.time > 3) {
          s.world.constrain(door, 0.49)
          if (this.boss && this.time > 6) {
            const handle = c.seatPoint(seat, true)
            const near = s.nav.nodes.filter(
              (n, i) => !s.nav.occupied[i] && n.distanceToSquared(handle) < 3.24,
            )
            const closest = near.sort((a, b) => a.distanceToSquared(f.pos) - b.distanceToSquared(f.pos))[0]
            if (closest) door.copy(closest)
          }
        }
        if (f.pos.distanceTo(door) < 0.77) {
          this.change('OpenVehicleDoor')
          seat.open = true
          break
        }
        if (this.total > 10 && !this.boss) {
          this.end()
          break
        }
        // Go around the bumper when approaching the far side.
        const goal = door
        s.nav.steer(f, goal, this.boss ? 6 : 4.4)
        f.state = 'ApproachVehicle'
        f.motion = 'run'
        break
      }
      case 'OpenVehicleDoor':
        f.motion = 'guard'
        f.face(heading(f.pos, c.pos))
        if (this.time > 0.34) {
          this.transfer = new Transfer(this.fleet, f, c, seat, true)
          this.change('EnterVehicle')
        }
        break
      case 'EnterVehicle':
        if (this.transfer!.tick(dt)) {
          this.change('StartEngine')
          c.engine = true
          s.fx('ignition', c.pos)
        }
        break
      case 'StartEngine':
        drive()
        if (this.time > 0.58) this.change('Drive')
        break
      case 'Drive': {
        if (c.stun > 0) {
          this.approach.reset()
          this.change('Reverse')
          break
        }
        if (this.time > 12 && !this.boss) {
          drive(0, 0, true)
          if (!c.speed) {
            c.engine = false
            this.transfer = new Transfer(this.fleet, f, c, seat, false)
            this.change('ExitVehicle')
          }
          break
        }
        if (!this.approach.drive(this.fleet, c, p.pos, dt)) break
        this.approach.reset()
        this.origin.copy(c.pos)
        this.target.copy(p.pos)
        this.change('PrepareVehicleAttack')
        this.victims.clear()
        this.hit = false
        s.fx('alarm', c.pos)
        s.fx('rev', c.pos)
        c.flash = true
        break
      }
      case 'PrepareVehicleAttack':
        drive(0, 0, true)
        // A dodge must remain effective. Check the original lane, never retarget a warning.
        if (!clearCharge(this.fleet, c, this.target)) {
          c.flash = false
          this.change('Drive')
          break
        }
        if (this.time >= drivingRules.warning) {
          c.flash = false
          this.runs++
          this.change('VehicleAttack')
        }
        break
      case 'VehicleAttack': {
        drive(1)
        if (
          c.crash ||
          this.time > 2.42 ||
          c.pos.distanceTo(this.origin) > this.origin.distanceTo(this.target) + 5 ||
          (this.time > 0.65 && c.speed < 1)
        ) {
          if (!this.hit) {
            s.stats.vehicleDodges++
            s.stats.score += 175
          }
          if (this.boss && this.runs >= drivingRules.maxBossRuns) c.damage(c.hp, s.fx)
          this.change('Brake')
        }
        break
      }
      case 'Brake':
        drive(0, 0, true)
        if (Math.abs(c.speed) < 0.1) this.change('RecoverVehicle')
        break
      case 'RecoverVehicle':
        drive(0, 0, true)
        if (this.time > drivingRules.missRecovery) {
          if (!this.boss || !c.hp) {
            c.engine = false
            this.transfer = new Transfer(this.fleet, f, c, seat, false)
            this.change('ExitVehicle')
          } else this.change('Drive')
        }
        break
      case 'Reverse':
        // The next search can reverse with a turn instead of backing blindly into traffic.
        drive(0, 0, true)
        if (!c.speed && !c.stun && this.time > 0.35) this.change('Drive')
        break
      case 'ExitVehicle':
        this.fleet.drive(c, brake, dt)
        if (this.transfer!.tick(dt)) {
          this.end()
          f.cool = 0.55
          f.shield = 0.43
        }
        break
    }
  }
  collide(s: Session) {
    const c = this.car
    if (
      !c ||
      this.finished ||
      !this.actor.seated ||
      Math.abs(c.speed) < 1.2 ||
      (this.state !== 'VehicleAttack' && this.state !== 'Brake')
    )
      return
    for (const v of s.actors) {
      if (!v.alive || v.seated || this.victims.has(v.id) || !c.contains(v.pos, 0.38)) continue
      this.victims.add(v.id)
      const special = this.boss && this.state === 'VehicleAttack'
      if (v.invulnerable) {
        if (v.hero && v.action === 'dodge' && !v.dodged) {
          s.stats.dodges++
          v.dodged = true
          s.fx('evade', v.pos)
        }
        continue
      }
      const force = dir(c.yaw + Math.sign(c.relative(v.pos).x || 1) * 0.88)
      const before = v.hp
      s.combat.hit(this.actor, v, impactDamage(Math.abs(c.speed), special), force, 12, 'slam', 'burst', true)
      if (v.hp === before) continue
      if (v.hero) {
        this.hit = true
        v.shield = 1.55
        s.fx('impact', v.pos)
      }
      if (v.alive) {
        v.act('fall', 0.51)
        v.knock = 1
      }
      s.fx('dust', v.pos)
    }
  }
}
