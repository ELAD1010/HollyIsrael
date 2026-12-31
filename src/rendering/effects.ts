import * as T from 'three'
import { dir } from '../combat/fighter'
export class Effects {
  mesh = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.82, depthWrite: false }),
    360,
  )
  ring = Array.from({ length: 360 }, () => ({
    pos: new T.Vector3(),
    vel: new T.Vector3(),
    life: 0,
    size: 0,
    color: new T.Color(),
    streak: false,
    g: 0,
  }))
  next = 0
  obj = new T.Object3D()
  constructor() {
    this.mesh.frustumCulled = false
  }
  clear() {
    this.mesh.count = 0
    for (const p of this.ring) p.life = 0
  }
  emit(key: string, where: T.Vector3, yaw = 0) {
    const mist = key === 'mist',
      win = key === 'victory',
      trail = key === 'trail'
    const n =
      (
        {
          mist: 8,
          trail: 10,
          burst: 14,
          ko: 21,
          splash: 21,
          break: 24,
          health: 15,
          refill: 15,
          dust: 2,
          victory: 142,
        } as Record<string, number>
      )[key] || 0
    for (let j = 0; j < n; j++) {
      const p = this.ring[this.next++ % this.ring.length],
        r = Math.random
      p.pos.copy(where)
      p.pos.y += win ? 2 : key === 'dust' ? 0.065 : mist ? 0 : 1.18
      p.streak = key === 'burst' || trail || mist
      p.vel.randomDirection().multiplyScalar(win ? 8 : 5 * r())
      p.vel.y += win ? 5 : 1.8
      p.g = 11
      p.color.set(
        key === 'splash' || key === 'refill'
          ? 0x50eaff
          : key === 'health'
            ? 0x46ff81
            : key === 'break'
              ? 0xffffff
              : key === 'dust'
                ? 0xeec994
                : [0xffed16, 0xff6013, 0xffffff, win ? 0x09d4ff : 0xffae18][j % 4],
      )
      p.size = 0.035 + r() * 0.062
      p.life = 0.22 + r() * 0.31
      if (mist || trail) {
        const d = dir(yaw + (trail ? j / 7 - 0.64 : r() * 0.96 - 0.48))
        p.vel.copy(d).multiplyScalar(mist ? 9.5 + 1.5 * r() : 5.4)
        p.vel.y = r() * 1.8 - 0.75
        p.g = 1
        p.pos.addScaledVector(d, mist ? 0.06 : 1.04)
        p.life = mist ? 0.33 : 0.145
        p.size = mist ? 0.018 + r() * 0.027 : 0.037
        if (mist) p.color.set(j % 3 ? 0xff7713 : 0xffcf47)
      } else if (key === 'burst') {
        p.size = 0.035 + r() * 0.03
        p.vel.randomDirection().multiplyScalar(4 + 3 * r())
        p.g = 4
        p.life = 0.17 + r() * 0.09
      } else if (key === 'dust') {
        p.size = 0.046
        p.vel.multiplyScalar(0.31)
        p.g = 3.8
        p.life = 0.22
      }
      if (win) p.life = 1.35
    }
  }
  tick(dt: number) {
    let n = 0
    for (const p of this.ring) {
      if (p.life <= 0) continue
      p.life -= dt
      if (p.life <= 0) continue
      p.vel.y -= dt * p.g
      p.pos.addScaledVector(p.vel, dt)
      const o = this.obj
      o.position.copy(p.pos)
      o.scale.setScalar(p.size * Math.min(1, p.life * 7))
      if (p.streak) {
        o.scale.z *= 3.7
        o.lookAt(p.pos.x + p.vel.x, p.pos.y + p.vel.y, p.pos.z + p.vel.z)
      } else {
        o.scale.y *= 1.65
        o.rotation.set(0, 0, p.life * 6)
      }
      o.updateMatrix()
      this.mesh.setMatrixAt(n, o.matrix)
      this.mesh.setColorAt(n++, p.color)
    }
    this.mesh.count = n
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
}
