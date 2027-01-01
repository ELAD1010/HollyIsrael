import { Vector3 as V } from 'three'
import { ParkingMission } from '../missions/parkingMission'
import { WeaponActions } from '../weapons/actions'
import { Combat } from '../combat/system'
import { Fighter, heading, type Feedback, type Role } from '../combat/fighter'
import { decide } from '../ai/brain'
import { Navigation, CrowdManager } from '../ai/navigation'
import { Physics } from '../physics/world'
import { Prop, unreserve } from '../physics/props'
import type { Controls } from '../core/input'
import type { LevelDefinition } from './definition'
import { CinemaMission } from '../cinema/mission'
import type { Input } from '../core/input'
export class Session {
  theater?: CinemaMission
  mission?: ParkingMission
  actors: Fighter[] = []
  props: Prop[] = []
  hero: Fighter
  world: Physics
  nav: Navigation
  crowd: CrowdManager
  combat: Combat
  weapons: WeaponActions
  wave = 0
  rest = 0
  freeze = false
  ended: '' | 'win' | 'lost' = ''
  outro = 0
  serial = 0
  panic = 0
  pickups: { pos: V; type: 'health' | 'refill' }[] = []
  constructor(
    public level: LevelDefinition,
    public fx: Feedback,
  ) {
    this.world = new Physics(level.bounds, level.solids.slice(), level.pools)
    this.nav = new Navigation(this.world)
    this.crowd = new CrowdManager(level.slots)
    this.hero = this.spawn('hero', new V(...level.spawn))
    this.hero.yaw = Math.PI
    for (const args of level.objects) this.props.push(new Prop(this.world, ...args))
    this.combat = new Combat(this.hero, this.actors, this.props, this.world, fx, level.friendlyFire)
    this.weapons = new WeaponActions(this.combat)
    if (level.finish === 'cinema') this.theater = new CinemaMission(this)
    else if (level.finish === 'mission') this.mission = new ParkingMission(this)
    else this.startWave(0, false)
  }
  get enemies() {
    return this.actors.slice(1)
  }
  get living() {
    return this.enemies.filter((e) => e.alive && !e.seated)
  }
  get stats() {
    return this.combat.stats
  }
  get rating() {
    if (this.theater) return this.theater.rating
    return this.stats.damage < 45 && this.stats.time < 185 ? 3 : this.stats.damage < 110 ? 2 : 1
  }
  spawn(role: Role, pos: V) {
    const id = this.serial++,
      look = role === 'hero' ? 0 : role === 'heavy' ? 6 : 1 + ((id - 1) % 5)
    const f = new Fighter(id, role, pos, look)
    f.body = this.world.actor(pos)
    this.actors.push(f)
    return f
  }
  startWave(index: number, announce = true) {
    for (const f of this.enemies) {
      f.held?.release()
      unreserve(f)
      this.world.world.removeRigidBody(f.body)
    }
    this.actors.length = 1
    this.wave = index
    this.rest = 0
    const { gates, waves } = this.level
    const order = gates.map((p, i) => ({ i, v: new V(...p) }))
    if (index)
      order.sort((a, b) => b.v.distanceToSquared(this.hero.pos) - a.v.distanceToSquared(this.hero.pos))
    waves[index].roles.forEach((role, i) => {
      let pos = order[i % order.length].v.clone()
      if (pos.distanceTo(this.hero.pos) < 4) pos.lerp(order[0].v, 0.35)
      const f = this.spawn(role, pos)
      f.yaw = heading(pos, this.hero.pos)
    })
    if (announce) this.fx('wave', this.hero.pos, index)
  }
  supplies() {
    this.pickups = this.level.refills.map((p, i) => ({ pos: new V(...p), type: i % 2 ? 'refill' : 'health' }))
    this.hero.hp = Math.min(100, this.hero.hp + 18)
    this.hero.energy = Math.min(100, this.hero.energy + 22)
  }
  step(dt: number, keys: Controls, yaw: number, lock?: Fighter) {
    if (this.theater) return this.theater.tick(dt, keys as Input)
    const p = this.hero,
      c = this.combat
    if (c.stop > 0) {
      c.queueInput(keys)
      c.stop -= dt
      return
    }
    if (this.ended) return
    if (!p.alive || this.outro) {
      this.outro += dt
      p.tick(dt)
      if (!p.alive) p.pos.addScaledVector(p.force, dt * Math.exp(-this.outro * 6))
      if (this.outro > 1.42) this.ended = p.alive ? 'win' : 'lost'
      return
    }
    if (this.mission) {
      if (!this.mission.before(dt, keys)) return
    }
    if (!this.mission?.searching) this.panic += dt
    const group = this.enemies
    for (const f of this.actors) {
      if (f.seated || (!f.hero && this.freeze)) continue
      f.lastPos.copy(f.pos)
      f.tick(dt)
      if (!f.alive) {
        f.vel.setScalar(0)
        f.state = 'KnockedOut'
      } else if (f.hero) c.control(keys, yaw, dt, lock)
      else {
        if (!this.mission?.controls(f)) decide(f, p, group, this.props, this.nav, this.crowd)
        if (!this.mission && f.action === 'wind' && f.age === 0) this.fx('quip', f.pos)
        f.motion = f.block
          ? 'block'
          : f.blind > 0
            ? 'blind'
            : f.held
              ? f.held.kind === 'knife'
                ? 'knife'
                : 'carry'
              : f.vel.lengthSq() > 0.15
                ? f.vel.length() > 2.6
                  ? 'run'
                  : 'walk'
                : 'guard'
      }
      if (f.alive) c.resolve(f, dt)
      f.pos.addScaledVector(f.vel, dt).addScaledVector(f.force, dt)
      f.force.multiplyScalar(Math.exp(-dt * 6.2))
      f.vertical -= dt * 17
      f.pos.y += f.vertical * dt
      if (f.pos.y < 0) {
        if (f.vertical < -4 && !f.action) {
          f.act('land', 0.16)
          this.fx('step', f.pos)
          this.fx('dust', f.pos)
        }
        f.pos.y = 0
        f.vertical = 0
      }
    }
    this.crowd.separate(this.actors)
    for (const f of this.actors) {
      if (f.seated) continue
      if (this.mission) this.mission.separate(f)
      else this.world.constrain(f.pos, 0.42 * f.scale)
      if (f.hero || !this.freeze) f.trackSteps(dt, this.fx)
      if (f.alive) f.body.setNextKinematicTranslation({ x: f.pos.x, y: f.pos.y + 0.93, z: f.pos.z })
    }
    this.physics(dt)
    if (this.mission) {
      this.mission.after(dt)
      return
    }
    this.waves(dt, group)
  }
  physics(dt: number) {
    const p = this.hero,
      c = this.combat
    this.world.world.timestep = dt
    this.world.world.step()
    this.weapons.update(dt)
    for (const o of this.props) o.update(dt, this.actors, this.fx, c.hit)
    for (const drop of this.pickups.slice())
      if (drop.pos.distanceTo(p.pos) < 1.24) {
        if (drop.type === 'health') p.hp = Math.min(100, p.hp + 49)
        else p.energy = 100
        this.fx(drop.type, drop.pos)
        this.pickups.splice(this.pickups.indexOf(drop), 1)
      }
  }
  waves(dt: number, group: Fighter[]) {
    const p = this.hero
    if (!p.alive) return
    if (this.rest > 0) {
      this.rest -= dt
      if (this.rest <= 0) this.startWave(this.wave + 1)
    } else if (!group.some((f) => f.alive)) {
      if (this.wave === this.level.waves.length - 1) {
        this.outro = 0.001
        p.held?.release()
        p.act('victory', 1.43)
        this.stats.score += this.level.reward + Math.round(p.hp * 10)
        this.fx('victory', p.pos)
      } else {
        this.rest = this.level.recovery
        this.supplies()
        this.fx('rest', p.pos)
      }
    }
  }
  dispose() {
    this.world.dispose()
  }
}
