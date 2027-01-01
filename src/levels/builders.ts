import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { paint } from '../rendering/summer'
import type { Point } from './definition'
export const V = T.Vector3,
  blue = 0x006cce,
  navy = 0x094277,
  yellow = 0xffbd12,
  teal = 0x08c4ba,
  red = 0xff4a32,
  white = 0xfff9e9,
  steel = 0x9caeb6
export class Builders {
  cube = new T.BoxGeometry()
  cylinder = new T.CylinderGeometry(1, 1, 1, 10)
  sphere = new T.SphereGeometry(1, 12, 8)
  colors = new Map<number, T.MeshStandardMaterial>()
  mat(c: number) {
    if (!this.colors.has(c)) this.colors.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.69 }))
    return this.colors.get(c)!
  }
  mesh(parent: T.Object3D, g: T.BufferGeometry, c: number | T.Material, x: number, y: number, z: number) {
    const m = new T.Mesh(g, typeof c === 'number' ? this.mat(c) : c)
    m.position.set(x, y, z)
    parent.add(m)
    m.castShadow = m.receiveShadow = true
    return m
  }
  box(
    parent: T.Object3D,
    c: number | T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const m = this.mesh(parent, this.cube, c, x, y, z)
    m.scale.set(w, h, d)
    return m
  }
  post(parent: T.Object3D, c: number, x: number, y: number, z: number, r: number, h: number) {
    const m = this.mesh(parent, this.cylinder, c, x, y, z)
    m.scale.set(r, h, r)
    return m
  }
  ball(parent: T.Object3D, c: number | T.Material, x: number, y: number, z: number, r: number, h = r, d = r) {
    const m = this.mesh(parent, this.sphere, c, x, y, z)
    m.scale.set(r, h, d)
    return m
  }
  rod(parent: T.Object3D, c: number, a: Point, b: Point, r = 0.065) {
    const A = new V(...a),
      B = new V(...b),
      C = A.clone().lerp(B, 0.5)
    const m = this.post(parent, c, C.x, C.y, C.z, r, A.distanceTo(B))
    m.quaternion.setFromUnitVectors(new V(0, 1, 0), B.sub(A).normalize())
    return m
  }
  tube(parent: T.Object3D, c: number | T.Material, path: Point[], r: number, segments = 48) {
    return this.mesh(
      parent,
      new T.TubeGeometry(new T.CatmullRomCurve3(path.map((v) => new V(...v))), segments, r, 12),
      c,
      0,
      0,
      0,
    )
  }
  sign(
    parent: T.Object3D,
    title: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    bg = '#004eb7',
    fg = '#fff',
  ) {
    const map = paint(1024, 256, (ctx) => {
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, 1024, 256)
      ctx.strokeStyle = '#ffffffaa'
      ctx.lineWidth = 5
      ctx.strokeRect(12, 12, 1000, 232)
      ctx.font = '900 162px "Rubik Variable",Arial'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.direction = 'rtl'
      ctx.fillStyle = fg
      ctx.fillText(title, 512, 141, 960)
    })
    return this.mesh(parent, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }), x, y, z)
  }
  // Bake bespoke meshes once. Batch repeated shapes separately in spatial cells.
  batch(group: T.Group, instance: T.BufferGeometry[] = []) {
    group.updateMatrixWorld()
    const repeated = new Map<string, T.Mesh[]>(),
      unique = new Map<T.Material, T.BufferGeometry[]>()
    group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      if ([this.cube, this.sphere, this.cylinder, ...instance].includes(o.geometry) && !o.material.map) {
        const { x, z } = o.getWorldPosition(new V()),
          key = [o.geometry.id, o.material.id, Math.floor((x + 24) / 48), Math.floor((z + 24) / 48)].join(':')
        if (!repeated.has(key)) repeated.set(key, [])
        repeated.get(key)!.push(o)
      } else {
        if (!unique.has(o.material)) unique.set(o.material, [])
        const g = o.geometry.clone().applyMatrix4(o.matrixWorld)
        unique.get(o.material)!.push(g.index ? g.toNonIndexed() : g)
      }
    })
    group.clear()
    for (const list of repeated.values()) {
      const inst = new T.InstancedMesh(list[0].geometry, list[0].material, list.length)
      list.forEach((m, i) => inst.setMatrixAt(i, m.matrixWorld))
      inst.castShadow = inst.receiveShadow = true
      group.add(inst)
    }
    unique.forEach((gs, mat) => {
      const m = new T.Mesh(mergeGeometries(gs), mat)
      m.castShadow = m.receiveShadow = true
      group.add(m)
    })
  }
}
