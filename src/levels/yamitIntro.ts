import { heading } from '../combat/fighter'
import type { ShotTrigger } from './definition'
export const triggers: Record<string, ShotTrigger> = {
  riot(s, dt, time, u) {
    const p = s.hero

    const [thief, second, third, bully] = s.enemies
    const chair = s.props.find((o) => o.kind === 'chair')!,
      table = s.props.find((o) => o.kind === 'table')!
    if (time <= dt) {
      thief.pos.set(chair.pos.x - 0.88, 0, chair.pos.z - 0.76)
      chair.reserve(thief)
      thief.yaw = heading(thief.pos, chair.pos)
      bully.pos.set(table.pos.x + 1.22, 0, table.pos.z - 0.14)
      bully.yaw = heading(bully.pos, table.pos)
      second.pos.x -= 1
      third.motion = 'walk'
      s.fx('alarm', bully.pos)
    }
    s.panic += dt
    third.pos.x -= dt * 0.54
    third.pos.z += dt * 0.52
    third.yaw = heading(third.pos, p.pos)
    thief.tick(dt)
    bully.tick(dt)
    if (u > 0.1 && u < 0.44 && !thief.action && !thief.held) thief.act('pickup', 1.05)
    if (u > 0.304 && !thief.held) {
      chair.attach(thief)
      s.fx('quip', thief.pos)
      s.fx('equip', thief.pos)
    }
    if (u > 0.44) {
      thief.motion = 'carry'
      thief.face(heading(thief.pos, p.pos), 0.061)
      thief.pos.z += dt * 0.62
    }
    if (u > 0.175 && u < 0.26 && !bully.action) bully.act('kick', 0.72)
    if (u > 0.266 && !table.left) {
      table.left = true
      table.body.setLinvel({ x: -1.1, y: 2.3, z: 1.5 }, true)
      table.body.setAngvel({ x: 4, y: 1, z: 3 }, true)
      s.fx('clack', table.pos)
    }
    for (const f of s.actors) f.body.setNextKinematicTranslation({ x: f.pos.x, y: 0.93, z: f.pos.z })
    s.world.world.timestep = dt
    s.world.world.step()
    for (const prop of s.props) if (!prop.owner) prop.pos.copy(prop.body.translation())
  },
  enter(s, dt, time, u, shot) {
    const p = s.hero

    s.panic += dt
    p.pos.z = s.level.spawn[2] + 1.28 * Math.max(0, 1 - 3 * u)
    p.motion = u < 0.33 ? 'walk' : u < 0.74 ? 'crack' : 'guard'
    if (time - dt < shot.time * 0.46 && u >= 0.46) s.fx('clack', p.pos)
  },
  follow(s, dt) {
    s.panic += dt
  },
}
