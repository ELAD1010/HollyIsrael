import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Animator, joints, names } from './animation'
const looks = [
  ['ffb47e', 'f3a523', 'fffefd', '142e69', '1661dd', '98562b'],
  ['d89059', '271d24', '18243a', 'fa353c', 'eb3c33', '351e1b'],
  ['ffd2a1', '7d3f1f', 'f44644', '20394f', 'ffeb14', '7c3821'],
  ['a96142', '201227', 'fff9e3', '1fd2b0', '008679', '2d1417'],
  ['eea767', '241922', 'ffbc05', 'd62973', 'de1556', '382131'],
  ['c27950', '332225', '00b8cf', '1a2555', 'ff7e3d', '36201c'],
  ['f9b481', '292338', '2152b8', 'ff9727', '0a9bff', '392136'],
  ...Array.from({ length: 2 }, () => ['d58955', '211820', '14151d', '44669a', 'dda537', '321c16']),
  ['ab633b', '161015', 'bb2244', '242933', 'edb122', '392131'],
  ['f7bd8c', '703826', '7d39c5', '191829', '8eedcd', '683926'],
  ['e49e64', '241825', '095249', 'abbeed', 'dd5122', '352025'],
]
const sleeveGeo = new T.SphereGeometry(0.159, 14, 10),
  sleeveMat = new T.MeshStandardMaterial({ color: 0x14151d })
const common = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.54, side: T.DoubleSide })
// Use bind-space grain to keep small material variations fixed on moving limbs.
common.onBeforeCompile = (program) => {
  program.vertexShader =
    'varying vec3 surfacePoint;\n' +
    program.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsurfacePoint=position;')
  program.fragmentShader =
    'varying vec3 surfacePoint;\n' +
    program.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
 float grain=fract(sin(dot(floor(surfacePoint*390.),vec3(13.19,63.11,48.29)))*19397.173);
 float visible=1.-smoothstep(.001,.005,length(fwidth(surfacePoint)));
 diffuseColor.rgb *= 1.+.067*(grain-.5)*visible;
 `,
    )
}
const groups: Record<string, string> = {
  patch: 'chest',
  vest: 'chest',
  sweep: 'head',
  chain: 'chest',
  quiff: 'head',
  crop: 'head',
  glasses: 'head',
  beard: 'head',
  flopL: 'footL',
  flopR: 'footR',
}
function compile(scene: T.Group, index = -1) {
  const list: T.BufferGeometry[] = []
  const [skin, hair, shirt, shorts, band, brow] = looks[Math.max(0, index)]
  const colors: Record<string, string> = {
    skin,
    hair,
    shirt,
    shorts,
    band,
    brow,
    tip: index === 0 ? 'ffc347' : hair,
    eyes: index === 0 ? '1474ee' : '512812',
  }
  const skip: Record<string, boolean> = {
    glasses: ![1, 4, 6, 7, 10].includes(index),
    chain: ![1, 3, 5, 6, 7, 8, 9].includes(index),
    patch: index !== 0,
    vest: index !== 0,
    sweep: index !== 0,
    quiff: ![0, 2, 5, 10].includes(index),
    beard: ![1, 3, 6, 9, 11].includes(index),
  }
  scene.updateMatrixWorld()
  scene.traverse((node) => {
    if (!(node instanceof T.Mesh)) return
    const part = node.parent === scene ? node.name : node.parent!.name
    const id = names.indexOf(groups[part] || part)
    if (index >= 0 && (skip[part] || part.startsWith(index === 0 ? 'flop' : 'foot'))) return
    if (index >= 0 && id < 0) throw Error('Missing joint ' + part)
    const g: T.BufferGeometry = node.geometry.clone().applyMatrix4(node.matrixWorld)
    const m = node.material as T.MeshStandardMaterial
    const color = index >= 0 && colors[m.name] ? new T.Color('#' + colors[m.name]) : m.color
    if ((index === 7 || index === 8) && part === 'crop') {
      const a = g.attributes.position
      for (let i = 0; i < a.count; i++) a.setY(i, 1.78 + (a.getY(i) - 1.78) * 0.92)
    }
    const n = g.attributes.position.count,
      attr = new Float32Array(3 * n),
      ids = new Uint16Array(4 * n),
      weights = new Float32Array(4 * n)
    // Keep the shirt hem at the waist during twists and soften joint seams.
    const hem = part === 'vest' || (part === 'chest' && m.name === 'shirt')
    const blend = index >= 0 && (hem || (m.name === 'skin' && /^(arm|fore)[LR]$/.test(part)))
    const parent = blend ? names.indexOf(joints[names[id]][0]) : -1
    for (let i = 0; i < n; i++) {
      color.toArray(attr, i * 3)
      ids[i * 4] = id
      weights[i * 4] = 1
      if (blend) {
        const y = g.attributes.position.getY(i)
        const weight = hem
          ? 1 - T.MathUtils.smoothstep(y, 0.935, 1.24)
          : 0.48 * T.MathUtils.smoothstep(y - joints[part][2], -0.13, 0.085)
        ids[i * 4 + 1] = parent
        weights[i * 4 + 1] = weight
        weights[i * 4] = 1 - weight
      }
    }
    g.setAttribute('color', new T.BufferAttribute(attr, 3))
    if (index >= 0) {
      g.setAttribute('skinIndex', new T.BufferAttribute(ids, 4))
      g.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
    }
    list.push(g)
  })
  return mergeGeometries(list)!
}
import { loadCars } from '../vehicles/view'
export class Assets {
  streetReady?: Promise<void>
  loadStreet() {
    return (this.streetReady ??= Promise.all([
      loadCars(),
      ...['cart', 'basket', 'crate', 'barrier', 'scooter', 'box', 'knife', 'cone'].map(async (k) => {
        const { scene } = await new GLTFLoader().loadAsync('./assets/models/' + k + '.glb')
        this.models.set(k, compile(scene))
      }),
    ]).then(() => {}))
  }
  models = new Map<string, T.BufferGeometry>()
  async load() {
    const loader = new GLTFLoader()
    await Promise.all(
      ['fighter', 'chair', 'ball', 'ring', 'table', 'bin', 'spray', 'bottle'].map(async (id) => {
        const { scene } = await loader.loadAsync('./assets/models/' + id + '.glb')
        if (id === 'fighter') looks.forEach((_, i) => this.models.set('look' + i, compile(scene, i)))
        else this.models.set(id, compile(scene))
      }),
    )
  }
  prop(key: string) {
    const obj = new T.Mesh(this.models.get(key), common)
    obj.castShadow = true
    obj.receiveShadow = true
    return obj
  }
  fighter(look: number) {
    const rig = new T.SkinnedMesh(this.models.get('look' + look), common)
    const bones: Record<string, T.Bone> = {}
    for (const [name, [parent, x, y, z]] of Object.entries(joints)) {
      const bone = (bones[name] = new T.Bone())
      bone.name = name
      bone.position.set(x, y, z)
      if (parent) {
        const [, a, b, c] = joints[parent]
        bone.position.sub(new T.Vector3(a, b, c))
      }
      ;(bones[parent] || rig).add(bone)
    }
    // The mixer owns head.quaternion. Apply vertical look on its own neck pivot.
    const neck = new T.Group()
    neck.position.copy(bones.head.position)
    bones.chest.add(neck)
    neck.add(bones.head)
    bones.head.position.setScalar(0)
    rig.bind(new T.Skeleton(Object.values(bones)))
    rig.castShadow = true
    rig.frustumCulled = false
    if (look === 7 || look === 8) {
      const buzz = new T.Mesh(sleeveGeo, sleeveMat)
      buzz.position.set(0, 0.324, -0.015)
      buzz.scale.set(1.3, 0.84, 1.2)
      bones.head.add(buzz)
    }
    if (look === 7 || look === 8)
      for (const side of ['L', 'R']) {
        const sleeve = new T.Mesh(sleeveGeo, sleeveMat)
        sleeve.position.y = -0.025
        bones['arm' + side].add(sleeve)
      }
    const can = this.prop('spray')
    can.scale.setScalar(0.78)
    can.position.set(0, -0.04, 0.066)
    can.visible = false
    bones.handR.add(can)
    return { rig, bones, neck, can, anim: new Animator(rig) }
  }
}
