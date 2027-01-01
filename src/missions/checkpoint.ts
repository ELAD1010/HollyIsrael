import { Vector3 as V } from 'three'
import { Prop } from '../physics/props'
import type { ParkingMission, PhaseId } from './parkingMission'
import { seatFighter } from '../vehicles/driving'
export type Checkpoint = ReturnType<typeof snapshot>
// Checkpoints are captured only on clean phase boundaries, before AI starts.
export function snapshot(m: ParkingMission, id: PhaseId) {
  const s = m.s
  return {
    id,
    stats: { ...s.stats },
    yaw: m.focusYaw,
    time: m.time,
    panic: s.panic,
    accuracy: m.bay.accuracy,
    cars: m.fleet.cars.map((c) => ({
      model: c.model,
      pos: c.pos.toArray(),
      yaw: c.yaw,
      hp: c.hp,
      hidden: c.hidden,
      engine: c.engine,
      seats: c.passengers.map((k) => s.actors.indexOf(k.occupant!)),
    })),
    actors: s.actors.map((f) => ({
      role: f.role,
      pos: f.pos.toArray(),
      yaw: f.yaw,
      look: f.look,
      hp: f.hp,
      max: f.max,
      minimumHP: f.minimumHP,
      speed: f.speed,
      special: f.special,
      scale: f.scale,
      stamina: f.stamina,
      energy: f.energy,
      resist: f.resist,
      motion: f.motion,
      choice: f.choice,
      slot: f.slot,
    })),
    props: s.props.map((o) => ({
      kind: o.kind,
      pos: o.pos.toArray(),
      hp: o.hp,
      owner: s.actors.indexOf(o.owner!),
      rotation: { ...o.body.rotation() },
      vel: { ...o.body.linvel() },
      spin: { ...o.body.angvel() },
    })),
    pickups: s.pickups.map((k) => ({ pos: k.pos.toArray(), type: k.type })),
  }
}
export function restore(m: ParkingMission, data: Checkpoint) {
  const s = m.s
  m.phases.current = data.id
  m.phases.time = 0
  m.time = data.time
  m.checkpoint = data
  m.focusYaw = data.yaw
  m.resetCamera = true
  m.bay.accuracy = data.accuracy
  s.panic = data.panic
  Object.assign(s.stats, data.stats)
  data.actors.forEach(({ pos, ...item }, i) => {
    const f = s.actors[i] ?? s.spawn(item.role, new V())
    m.stand(f, new V(...pos), item.yaw)
    Object.assign(f, item)
  })
  data.cars.forEach((info, i) => {
    const [x, , z] = info.pos
    const c = m.fleet.cars[i] ?? m.fleet.add(info.model, x, z)
    c.place(x, z, info.yaw)
    c.engine = info.engine
    c.hp = info.hp
    c.hidden = info.hidden
    c.body.setEnabled(!c.hidden)
    if (!c.hp) m.disabled.add(c)
    c.passengers.forEach((seat, k) => {
      seat.occupant = undefined
      const f = s.actors[info.seats[k]]
      if (f) seatFighter(f, c, seat)
    })
  })
  m.arrivals = m.fleet.cars.slice(3)
  for (const o of s.props) s.world.world.removeRigidBody(o.body)
  s.props.length = 0
  for (const item of data.props) {
    const f = s.actors[item.owner]
    const o = new Prop(s.world, item.kind, item.pos[0], item.pos[2])
    o.pos.fromArray(item.pos)
    o.body.setTranslation(o.pos, true)
    o.body.setRotation(item.rotation, true)
    o.body.setLinvel(item.vel, true)
    o.body.setAngvel(item.spin, true)
    o.hp = item.hp
    if (!o.hp) o.body.setEnabled(false)
    if (f) {
      o.pos.copy(f.pos)
      o.reserve(f)
      o.attach(f)
    }
    s.props.push(o)
  }
  s.pickups = data.pickups.map((k) => ({ type: k.type, pos: new V(...k.pos) }))
  if (data.id === 'argument') m.phases.go('argument')
  else m.navigation()
  if (data.id === 'arrival') m.dialogue.say('שלומי', 'חכו חכו, הנה החברים שלי מגיעים!', 3.6)
  m.flash('חזרה לנקודת השמירה')
}
