import * as T from 'three'
import { Assets } from './assets'
import { Effects } from './effects'
import { streetFocus } from './streetVisibility'
import { Street } from '../levels/street'
import { MissionView } from './missionView'
import { Park } from '../levels/park'
import { Follow } from './camera'
import { paint } from './summer'
import { save } from '../core/save'
import type { Session } from '../levels/session'
import { pickupContact, type Fighter } from '../combat/fighter'
import type { Prop } from '../physics/props'
function groundPose(o: Prop, position: T.Vector3, rotation: T.Quaternion) {
  position.copy(o.pos)
  rotation.copy(o.body.rotation())
  if (o.kind === 'knife') {
    rotation.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2))
    position.add(new T.Vector3(0, 0.25, 0).applyQuaternion(rotation))
  }
}
const shadowMap = paint(64, 64, (c) => {
  const r = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, '#1b10259e')
  r.addColorStop(1, '#25153300')
  c.fillStyle = r
  c.fillRect(0, 0, 64, 64)
})
const shadow = new T.Mesh(
  new T.PlaneGeometry(1.54, 1.18),
  new T.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }),
)
shadow.rotation.x = -Math.PI / 2
const pickupRing = new T.Mesh(
  new T.TorusGeometry(0.51, 0.037, 6, 24),
  new T.MeshBasicMaterial({ color: 0xffe014 }),
)
pickupRing.rotation.x = Math.PI / 2
const cross = new T.Mesh(new T.BoxGeometry(0.47, 0.15, 0.12), new T.MeshBasicMaterial({ color: 0xffffff }))
const red = new T.Mesh(new T.BoxGeometry(0.7, 0.67, 0.44), new T.MeshStandardMaterial({ color: 0xeb182b }))
type Environment = Pick<Park, 'root' | 'level' | 'update'> & Partial<Pick<Park, 'canopies'>>
export const environments: Record<string, new (level: Session['level'], assets: Assets) => Environment> = {
  park: Park,
  street: Street,
}
import { TheaterView } from '../cinema/view'
export class Stage {
  hall?: TheaterView
  skyLight = new T.HemisphereLight(0xe1f1ff, 0xb9c3eb)
  renderer: T.WebGLRenderer
  cam = new T.PerspectiveCamera(60, 1, 0.06, 210)
  scene = new T.Scene()
  sun = new T.DirectionalLight(0xfff0d8)
  follow = new Follow(this.cam)
  effects = new Effects()
  missionView?: MissionView
  park?: Environment
  actors = new Map<Fighter, ReturnType<Assets['fighter']>>()
  objects = new Map<Prop, T.Mesh>()
  dynamic = new T.Group()
  drops = new Map<unknown, T.Group>()
  titleScene = new T.Scene()
  titleCam = new T.PerspectiveCamera(42, 1, 0.1, 40)
  ball?: T.Mesh
  drops3D = new T.Group()
  constructor(
    public canvas: HTMLCanvasElement,
    public assets: Assets,
  ) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
    this.renderer.shadowMap.type = T.PCFSoftShadowMap
    this.sun.position.set(-20, 29, 12)
    this.sun.castShadow = true
    Object.assign(this.sun.shadow.camera, { left: -23, right: 23, top: 23, bottom: -23, near: 0.1, far: 82 })
    this.sun.shadow.normalBias = 0.018
    this.sun.shadow.bias = -0.00018
    this.scene.add(this.sun, this.dynamic, this.effects.mesh)
    this.effects.clear()
    this.scene.fog = new T.FogExp2(0xc3e8ff, 0.0108)
    this.titleCam.position.z = 10
    const light = new T.DirectionalLight(0xfffbdd, 2.48)
    light.position.set(-4, 6, 3)
    this.titleScene.add(new T.HemisphereLight(0xfafaff, 0x3b99ff, 2), light, this.drops3D)
    const drop = new T.Mesh(
      new T.SphereGeometry(0.04, 9, 7),
      new T.MeshPhongMaterial({
        color: 0xc6faff,
        specular: 0xffffff,
        shininess: 36,
        opacity: 0.56,
        transparent: true,
      }),
    )
    for (let i = 0; i < 76; i++) {
      const d = drop.clone()
      d.scale.setScalar(0.35 + Math.random() * 0.91)
      d.scale.y *= 1.4
      this.drops3D.add(d)
    }
    this.resize()
    addEventListener('resize', () => this.resize())
  }
  resize() {
    const q = save.settings.quality,
      r = this.renderer
    r.setPixelRatio(Math.min(devicePixelRatio, [0.72, 1, 1.45, 2][q]))
    r.setSize(innerWidth, innerHeight, false)
    r.shadowMap.enabled = q > 0
    const res = [512, 1024, 2048, 4096][q]
    if (this.sun.shadow.mapSize.x !== res) {
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
      this.sun.shadow.mapSize.set(res, res)
    }
    for (const c of [this.cam, this.titleCam]) {
      c.aspect = innerWidth / innerHeight
      // Keep nearby opponents and the road in view when the phone is upright.
      if (c === this.cam)
        c.zoom = document.documentElement.classList.contains('touch')
          ? T.MathUtils.clamp(Math.sqrt(c.aspect), 0.62, 1)
          : 1
      c.updateProjectionMatrix()
    }
  }
  title(t: number) {
    const width = this.cam.aspect * 7.67
    if (!this.ball && this.assets.models.has('ball')) {
      this.ball = this.assets.prop('ball')
      this.titleScene.add(this.ball)
    }
    if (this.ball) {
      this.ball.position.set(
        width * (0.004 + Math.sin(t * 0.53) * 0.016),
        2.92 + Math.sin(t * 0.91) * 0.18,
        -0.65,
      )
      this.ball.rotation.set(t * 0.38, 0.4 + t * 0.32, -0.64)
      this.ball.scale.setScalar(1.24)
      this.ball.visible = this.cam.aspect > 1.2
    }
    this.drops3D.children.forEach((d, i) => {
      const life = (t * 0.44 + i * 0.617) % 1
      d.position.set(
        width * ((i % 3 === 0 ? -0.18 : -0.45) + Math.sin(i * 673) * (0.17 + 0.19 * life)),
        -4.32 + life * (1 - life) * (6 + Math.sin(25 * i) * 5),
        1 + Math.sin(12 * i),
      )
    })
    this.renderer.render(this.titleScene, this.titleCam)
  }
  load(s: Session) {
    this.clear()
    if (s.theater) {
      this.hall = new TheaterView(this.assets, s.theater)
      return
    }
    if (this.park?.level !== s.level) {
      if (this.park) {
        if (this.park instanceof Street) this.park.dispose()
        const shared = new Set(this.assets.models.values())
        this.park.root.traverse((o) => {
          if (o instanceof T.Mesh && !shared.has(o.geometry)) {
            o.geometry.dispose()
            if (o instanceof T.InstancedMesh) o.dispose()
            o.material.map?.dispose()
            o.material.dispose()
          }
        })
        this.scene.remove(this.park.root)
      }
      this.park = new environments[s.level.environment](s.level, this.assets)
      this.scene.add(this.park.root)
      this.sun.intensity = s.level.lighting.sun
      this.skyLight.intensity = s.level.lighting.sky
      this.scene.add(this.skyLight)
    }
    if (s.mission) {
      this.missionView = new MissionView()
      this.dynamic.add(this.missionView.root)
    }
    const street = !!s.mission
    this.scene.fog = new T.FogExp2(street ? 0xffc592 : 0xc3e8ff, street ? 0.013 : 0.0108)
    this.sun.color.set(street ? 0xffbf78 : 0xfff0d8)
    this.skyLight.color.set(street ? 0xffeee5 : 0xe1f1ff)
    this.sun.position.set(...((street ? [-22, 19, -48] : [-20, 29, 12]) as [number, number, number]))
    const r = street ? 48 : 23
    Object.assign(this.sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, far: street ? 140 : 82 })
    this.sun.shadow.camera.updateProjectionMatrix()
    this.follow = new Follow(this.cam, this.park.canopies, s.mission?.fleet)
  }
  clear() {
    this.hall?.dispose()
    this.hall = undefined
    for (const view of this.actors.values()) view.anim.dispose()
    this.missionView?.dispose()
    this.missionView = undefined
    this.dynamic.clear()
    this.objects.clear()
    this.actors.clear()
    this.drops.clear()
    this.effects.clear()
  }
  render(s: Session, dt: number, t: number) {
    if (s.theater && this.hall) {
      this.hall.update(s.theater, this.cam, dt)
      this.renderer.render(this.hall.scene, this.cam)
      return
    }
    this.park!.update(t, s.panic, this.cam.position)
    for (const [actor, view] of this.actors)
      if (!s.actors.includes(actor)) {
        view.anim.dispose()
        view.rig.removeFromParent()
        this.actors.delete(actor)
      }
    for (const f of s.actors) {
      let view = this.actors.get(f)
      if (view && view.rig.geometry !== this.assets.models.get('look' + f.look)) {
        view.anim.dispose()
        view.rig.removeFromParent()
        view = undefined
      }
      if (!view) {
        view = this.assets.fighter(f.look)
        this.dynamic.add(view.rig)
        this.actors.set(f, view)
        view.rig.add(shadow.clone())
      }
      const { rig, anim, can } = view
      rig.visible = f.died < 2
      if (!rig.visible) continue
      rig.position.copy(f.pos)
      rig.rotation.y = f.yaw
      if (f.hero && !this.follow.free) view.neck.rotation.x = f.alive && !s.outro ? this.follow.lookPitch : 0
      rig.scale.setScalar(
        f.seated ? T.MathUtils.lerp(f.scale, 0.795, f.motion === 'enter' ? f.seatPhase : 1) : f.scale,
      )
      rig.scale.x *= f.role === 'heavy' ? 1.34 : f.look === 2 ? 0.89 : 1
      const sh = rig.children.at(-1)!
      sh.visible = !f.seated
      sh.position.y = (0.022 - f.pos.y) / f.scale
      if (f.died > 1.58) rig.position.y -= (f.died - 1.58) * 3
      can.visible = ((!f.action && f.motion === 'spray') || f.slot === 2) && !f.held
      anim.play(f, dt)
    }
    for (const o of s.props) {
      let obj = this.objects.get(o)
      if (!obj) {
        obj = this.assets.prop(o.kind)
        this.objects.set(o, obj)
        this.dynamic.add(obj)
        obj.add(shadow.clone())
      }
      obj.visible = o.hp > 0
      if (!obj.visible) continue
      obj.children[0].visible = false
      if (o.owner) {
        const f = o.owner,
          { bones } = this.actors.get(f)!
        if (o.kind === 'knife') {
          bones.handR.getWorldPosition(obj.position)
          bones.handR.getWorldQuaternion(obj.quaternion)
          obj.rotateX(-0.45)
        } else {
          bones.handL.getWorldPosition(obj.position)
          obj.position.lerp(bones.handR.getWorldPosition(new T.Vector3()), 0.5)
          obj.position.y += o.kind === 'chair' ? 0.41 : 0.32
          if (o.kind === 'chair') {
            obj.position.x += Math.sin(f.yaw) * 0.18
            obj.position.z += Math.cos(f.yaw) * 0.18
          }
          obj.rotation.set(-0.33, f.yaw, 0, 'YXZ')
        }
        if (f.action === 'pickup' && f.phase < 0.95) {
          // Ease out of the last physics pose instead of snapping to the hands.
          const ground = new T.Vector3()
          const rotation = new T.Quaternion()
          groundPose(o, ground, rotation)
          const weight = 1 - T.MathUtils.smoothstep(f.phase, pickupContact, 0.95)
          obj.position.lerp(ground, weight)
          obj.quaternion.slerp(rotation, weight)
          // Curve rear pickups around the shoulder, keeping the camera and aim fixed.
          const sin = Math.sin(f.yaw),
            cos = Math.cos(f.yaw)
          const ahead = (ground.x - f.pos.x) * sin + (ground.z - f.pos.z) * cos
          const arc = (1 - T.MathUtils.smoothstep(ahead, -0.6, 0.6)) * 4 * weight * (1 - weight)
          obj.position.x += cos * o.pickupSide * arc * 0.9
          obj.position.z -= sin * o.pickupSide * arc * 0.9
        }
      } else {
        groundPose(o, obj.position, obj.quaternion)
        const sh = obj.children[0]
        sh.scale.setScalar(o.kind === 'bottle' || o.kind === 'knife' ? 0.24 : o.kind === 'ball' ? 0.57 : 0.88)
        sh.visible = o.pos.y < 1 && !o.wet
        sh.position.set(0, -o.pos.y + 0.008, 0).applyQuaternion(obj.quaternion.clone().invert())
        sh.quaternion.copy(obj.quaternion).invert().multiply(shadow.quaternion)
      }
    }
    for (const [k, obj] of this.drops)
      if (!s.pickups.includes(k as never)) {
        this.drops.delete(k)
        obj.removeFromParent()
      }
    for (const drop of s.pickups) {
      let obj = this.drops.get(drop)
      if (!obj) {
        obj = new T.Group()
        const item = new T.Group()
        obj.add(pickupRing.clone(), item)
        if (drop.type === 'health') {
          item.add(red.clone())
          for (let i = 0; i < 2; i++) {
            const line = cross.clone()
            line.rotation.z = (i * Math.PI) / 2
            line.position.z = 0.211
            item.add(line)
          }
        } else {
          const can = this.assets.prop('spray')
          can.scale.setScalar(3)
          item.add(can)
        }
        this.drops.set(drop, obj)
        this.dynamic.add(obj)
      }
      obj.position.copy(drop.pos).y = 0.11
      obj.children[1].position.y = 0.64 + Math.sin(t * 4) * 0.12
      obj.rotation.y = t * 2
    }
    if (s.mission) this.missionView?.update(s.mission, this)
    this.effects.tick(dt)
    const onFoot = s.mission?.mode === 'foot' && s.mission.phase !== 'arrival' && !this.follow.free
    streetFocus(this.cam, onFoot ? s.hero.pos : undefined)
    this.renderer.render(this.scene, this.cam)
  }
}
