import * as T from 'three'
import { streetOccluders } from './streetVisibility'
import { Fighter } from '../combat/fighter'
import { Builders } from '../levels/builders'
import { CarView } from '../vehicles/view'
import type { ParkingMission } from '../missions/parkingMission'
import type { Stage } from './stage'
import { paint } from './summer'
const b = new Builders()
function strip(color: number) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  mesh.rotation.x = -Math.PI / 2
  return mesh
}
export class MissionView {
  root = new T.Group()
  cars: CarView[] = []
  bay = new T.Group()
  lane = new T.Group()
  phone = new T.Group()
  shades = new T.Group()
  ticket = new T.Group()
  motorist = new Fighter(-2, 'brawler', new T.Vector3(), 2)
  rider?: ReturnType<Stage['assets']['fighter']>
  constructor() {
    this.root.add(this.bay, this.lane, this.phone, this.ticket, this.shades)
    const area = strip(0x23ff68)
    area.scale.set(3.46, 10, 1)
    this.bay.add(area)
    this.bay.position.set(7, 0.03, 0)
    const green = new T.MeshBasicMaterial({ color: 0x6aff91 })
    for (const s of [-1, 1]) {
      b.box(this.bay, green, s * 1.73, 0.02, 0, 0.083, 0.048, 10)
      b.box(this.bay, green, 0, 0.02, s * 5, 3.51, 0.048, 0.08)
      for (let i = -1; i <= 1; i++)
        b.box(this.bay, green, 0.46 * s, 0.045, i * 2.75, 1.26, 0.03, 0.24).rotation.y = -0.74 * s
    }
    const zone = strip(0xff1f12)
    zone.scale.set(3.35, 22, 1)
    zone.position.z = 11
    this.lane.add(zone)
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++)
        b.box(this.lane, 0xffb54b, 0.58 * s, 0.032, 2 + i * 3.4, 1.47, 0.022, 0.17).rotation.y = 0.63 * s
    b.box(this.phone, 0x152331, 0, 0, 0, 0.14, 0.243, 0.052)
    b.box(this.phone, 0x58aaff, 0, 0, 0.028, 0.114, 0.201, 0.009)
    b.box(this.shades, 0x171620, 0, 0.035, 0, 0.36, 0.022, 0.026)
    for (const s of [-1, 1]) {
      b.ball(this.shades, 0x151622, s * 0.09, 0, 0, 0.102, 0.062, 0.024)
      b.box(this.shades, 0x171620, s * 0.178, 0.028, -0.09, 0.018, 0.024, 0.21)
    }
    const paper = paint(256, 384, (c) => {
      c.fillStyle = '#fff3b8'
      c.fillRect(0, 0, 256, 384)
      c.textAlign = 'center'
      c.fillStyle = '#a92218'
      c.font = '900 46px Arial'
      c.fillText('דוח חניה', 128, 69)
      c.fillStyle = '#161529'
      c.font = 'bold 56px Arial'
      c.fillText('₪ 250', 128, 184)
      for (let i = 0; i < 34; i++) c.fillRect(29 + 6 * i, 282, 1 + (i % 4), 58)
    })
    b.mesh(
      this.ticket,
      new T.PlaneGeometry(0.32, 0.45),
      new T.MeshBasicMaterial({ map: paper, side: T.DoubleSide }),
      0,
      0,
      0,
    )
  }
  update(m: ParkingMission, stage: Stage) {
    const t = m.time
    m.fleet.cars.forEach((c, i) => {
      let v = this.cars[i]
      if (!v) {
        v = this.cars[i] = new CarView(c, 41 + i)
        streetOccluders(v.root)
        this.root.add(v.root)
      }
      v.update(t)
    })
    if (!this.rider) {
      this.rider = stage.assets.fighter(2)
      this.rider.rig.scale.setScalar(0.78)
      this.cars[2].body.add(this.rider.rig)
      this.rider.rig.position.set(0.44, -0.16, 0.17)
      this.motorist.motion = 'drive'
    }
    this.motorist.steering = m.leaving.steer
    this.rider.anim.play(this.motorist, 1 / 60)
    this.bay.visible = m.phase === 'park'
    this.bay.position.y = 0.032 + 0.009 * Math.sin(t * 5)
    const ai = m.attacker
    this.lane.visible = !!ai?.danger
    if (ai?.danger && ai.car) {
      this.lane.position.copy(ai.origin).y = 0.042
      this.lane.rotation.y = ai.car.yaw
      this.lane.scale.z = (ai.origin.distanceTo(ai.target) + 5) / 22
    }
    this.phone.visible = m.phone
    const bb = stage.actors.get(m.boss),
      hero = stage.actors.get(m.s.hero)
    if (m.phone && bb) {
      bb.bones.head.localToWorld(this.phone.position.set(-0.259, 0.09, 0.153))
      this.phone.rotation.set(-0.24, m.boss.yaw + 0.98, 0.14, 'YXZ')
    }
    this.ticket.visible = m.ticket || m.s.hero.motion === 'ticket'
    if (m.ticket) {
      this.ticket.position.copy(m.player.local(0.49, 0.994, 1.107))
      this.ticket.rotation.set(-0.76, m.player.yaw, 0, 'YXZ')
    } else if (this.ticket.visible && hero) {
      hero.bones.handR.getWorldPosition(this.ticket.position)
      this.ticket.position.y += 0.12
      this.ticket.position.lerp(
        m.player.local(0.49, 0.994, 1.107),
        1 - T.MathUtils.smoothstep(m.film.time, 0, 0.61),
      )
      this.ticket.rotation.set(0.46, m.s.hero.yaw, 0, 'YXZ')
    }
    this.shades.visible = m.shades
    if (m.phase === 'rage' && m.phases.time < 1.4) {
      const u = m.phases.time / 1.4
      this.shades.position.copy(m.boss.pos).addScaledVector(new T.Vector3(1, 0, 0.5), u * 1.85)
      this.shades.position.y = 0.08 + 1.81 * (1 - u) + Math.sin(u * Math.PI) * 0.9
      this.shades.rotation.x = u * Math.PI * 4
    }
  }
  dispose() {
    this.rider?.anim.dispose()
    this.rider?.rig.removeFromParent()
    this.root.traverse((v) => {
      if (v instanceof T.Mesh) {
        v.geometry.dispose()
        v.material.map?.dispose()
        v.material.dispose()
      }
    })
  }
}
