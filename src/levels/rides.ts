import * as T from 'three'
import { Builders, blue, navy, red, white, steel, teal, yellow } from './builders'
import type { Point } from './definition'
export function buildRide(b: Builders, g: T.Group, kind: string) {
  const pipe = (color: number, path: Point[], r: number, open = false) => {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)))
    const m = b.tube(g, color, path, r, 96)
    if (open) {
      const geom = new T.TubeGeometry(curve, 96, r, 18)
      for (let i = 0; i <= 96; i++) {
        const axis = geom.tangents[i],
          side = new T.Vector3().crossVectors(axis, new T.Vector3(0, 1, 0)).normalize(),
          up = new T.Vector3().crossVectors(side, axis).normalize()
        for (let j = 0; j <= 18; j++) {
          const a = (j / 18 - 0.5) * Math.PI * 1.07,
            p = curve
              .getPointAt(i / 96)
              .addScaledVector(side, Math.sin(a) * r)
              .addScaledVector(up, -Math.cos(a) * r)
          geom.attributes.position.setXYZ(i * 19 + j, p.x, p.y, p.z)
        }
      }
      geom.computeVertexNormals()
      m.geometry = geom
      b.mat(color).side = T.DoubleSide
    } else {
      for (let j = 1; j <= 18; j++) {
        const u = j / 18,
          p = curve.getPointAt(u),
          collar = b.mesh(
            g,
            new T.TorusGeometry(r, 0.038, 5, 16),
            color === blue ? navy : steel,
            p.x,
            p.y,
            p.z,
          )
        collar.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), curve.getTangentAt(u))
      }
    }
  }
  if (kind === 'speed' || kind === 'tubes') {
    const spiral = kind === 'speed',
      h = spiral ? 13 : 11
    for (const s of [-1, 1]) {
      for (const z of [-13, -9]) b.post(g, steel, s * 2, h / 2, z, 0.16, h)
      for (let k = 0; k < 6; k++) {
        b.rod(g, steel, [s * 2, 2 * k, -13], [s * 2, 2 * k + 2, -9])
        b.rod(g, steel, [s * 2, 2 * k, -9], [s * 2, 2 * k + 2, -13])
        b.box(g, white, 0, k * 2.1 + 1, -11, 4.1, 0.16, 4.2)
        for (let j = 0; j < 11; j++)
          b.box(g, steel, s * 0.79, k * 2.1 + 0.18 * j + 1.1, -12.7 + j * 0.31, 1.4, 0.12, 0.35)
      }
      if (spiral) {
        pipe(
          0xffdc31,
          [
            [s * 1.18, 13, -11],
            [s * 1.18, 12.55, -8],
            [s * 1.18, 9, -5],
            [s * 1.18, 3.3, -2],
            [s * 1.18, 1.1, 0.1],
            [s * 1.18, 1, 2.1],
          ],
          0.91,
          true,
        )
        b.tube(
          g,
          0x79d7e7,
          [
            [s * 1.18, 1.1, 1.7],
            [s * 1.18, 0.88, 2.4],
            [s * 1.18, 0.02, 3.4],
          ],
          0.56,
          10,
        )
      }
      const points: Point[] = [[s * 1.7, h - 0.4, -10]]
      for (let i = 0; i <= 30; i++) {
        const a = (i / 30) * 2 * Math.PI * 1.55 + 0.1
        points.push([s * (6.47 + 3.63 * Math.sin(a)), h - 1.4 - (i * (h - 3.9)) / 30, -6.7 - 5 * Math.cos(a)])
      }
      points.push([s * 4.52, 1.42, -0.58], [s * 4.38, 1.05, 2.2])
      pipe(spiral ? blue : s > 0 ? 0x0a4670 : 0x119692, points, 0.84)
      for (const i of [5, 10, 15, 20, 25, 30]) {
        const [x, y, z] = points[i]
        b.post(g, steel, x, y / 2, z, 0.125, y - 0.6)
        b.box(g, navy, x, y - 0.83, z, 1.6, 0.14, 0.35)
      }
      for (let i = 0; i < 5; i++) b.post(g, navy, s * 2, h + 0.5, -13 + i, 0.034, 1)
      b.rod(g, navy, [s * 2, h + 1, -13], [s * 2, h + 1, -9])
    }
    b.box(g, white, 0, h, -11, 5, 0.26, 4.7)
    for (let x of [-2.15, 2.15]) b.post(g, white, x, h + 1.45, -11, 0.073, 3)
    b.mesh(g, new T.ConeGeometry(4.3, 1.5, 4), spiral ? yellow : white, 0, h + 3.27, -11).rotation.y =
      Math.PI / 4
    if (!spiral) {
      b.box(g, 0xffd6ac, 0, 5.3, -11, 4.3, 11, 4.25)
      for (let y = 1; y < 11; y += 2.3) b.box(g, navy, 0, y, -8.83, 3.6, 1.06, 0.15)
      pipe(
        0x272943,
        [
          [0, 10, -10],
          [0, 9, -4],
          [3, 8, -2],
          [6, 7, -5],
          [1, 6, -8],
          [-4, 5, -4],
          [0, 3, 0],
          [2, 1, 4],
        ],
        0.83,
      )
    }
  } else if (kind === 'racer') {
    const palette = [0xf63618, 0xff8c13, 0xffd321, 0x1abf74, 0x06a7ee, 0x2455d6, 0x7f4ccf, 0xdc358c]
    palette.forEach((c, i) => {
      let x = (i - 3.5) * 1.46
      pipe(
        c,
        [
          [x, 13, -27],
          [x, 12.8, -24],
          [x, 8, -17],
          [x, 7, -13],
          [x, 3, -8],
          [x, 1, -4],
          [x, 0.87, 3],
        ],
        0.75,
        true,
      )
      for (let [h, z] of [
        [12, -25],
        [7, -15],
        [3, -8],
      ])
        b.post(g, steel, x, h / 2, z, 0.11, h)
    })
    b.box(g, white, 0, 14, -28, 13, 3, 5)
    b.sign(g, 'מגלשות הקשת', 0, 14.3, -25.4, 7, 1.6)
  } else if (kind === 'tent') {
    b.post(g, white, 0, 2, 0, 15, 4)
    b.post(g, navy, 0, 2.2, 0, 15.1, 1.7)
    const profile = Array.from(
      { length: 24 },
      (_, i) => new T.Vector2(i * 0.74, 4.3 + 13 * Math.pow(1 - i / 23, 3)),
    )
    b.mesh(g, new T.LatheGeometry(profile.reverse(), 52), white, 0, 0, 0)
    b.ball(g, white, 0, 17, 0, 1)
  } else if (kind === 'gate') {
    for (let i = -2; i <= 2; i++) {
      b.mesh(g, new T.ConeGeometry(2.82, 1.4, 4), white, i * 4, 4.1, 0).rotation.y = Math.PI / 4
      b.post(g, steel, i * 4, 2, 0, 0.13, 4)
    }
    b.sign(g, 'ימית 2000', 0, 5.5, 0.45, 8, 2, '#0168ab', '#ffde23')
    for (let i = 0; i < 4; i++) b.box(g, white, 0, 0.1 * i, 3 - i, 12, 0.18, 1)
  } else if (kind === 'bowl') {
    for (let j = 0; j < 24; j++) {
      const strip = new T.CylinderGeometry(4, 1.6, 2, 3, 1, true, (j * Math.PI) / 12, Math.PI / 12)
      b.mesh(g, strip, j % 2 ? white : teal, 0, 2, 0)
    }
    pipe(
      blue,
      [
        [0, 9, -10],
        [0, 8, -7],
        [0, 3.7, -4],
        [0, 3.4, -3],
      ],
      0.75,
    )
  } else if (kind === 'kids') {
    for (let i = -1; i <= 1; i++) {
      b.post(g, red, i * 4, 2, 0, 0.14, 4)
      b.mesh(g, new T.ConeGeometry(2, 1.33, 8), yellow, i * 4, 4.7, 0)
      pipe(
        i ? teal : red,
        [
          [i * 4, 3, 0],
          [i * 4, 2, -2],
          [i * 5, 0.8, -5],
        ],
        0.75,
        true,
      )
    }
  } else if (kind === 'lifeguard') {
    for (const x of [-0.8, 0.8]) for (const z of [-0.7, 0.7]) b.post(g, white, x, 2, z, 0.071, 4)
    b.box(g, white, 0, 1.92, 0, 2.3, 0.22, 2)
    b.mesh(g, new T.ConeGeometry(2.25, 1, 4), teal, 0, 4.35, 0).rotation.y = Math.PI / 4
    b.sign(g, 'מציל', 0, 2.32, 0.96, 1.92, 0.73, '#f02d28')
    for (let j = 0; j < 7; j++) b.box(g, white, 0, j * 0.28, 2.5 - j * 0.26, 1.13, 0.1, 0.28)
  } else if (kind === 'courts') {
    b.box(g, 0xc86f50, 0, 0.03, 0, 26, 0.2, 37)
    for (let i = -1; i <= 1; i++) b.box(g, white, i * 11, 0.14, 0, 0.15, 0.01, 34)
    for (const s of [-1, 1]) {
      b.box(g, white, 0, 0.14, s * 17, 22, 0.01, 0.15)
      b.box(g, white, 0, 3, s * 16, 2.8, 1.55, 0.2)
      b.post(g, navy, 0, 1.5, s * 16, 0.14, 3)
    }
  }
}
