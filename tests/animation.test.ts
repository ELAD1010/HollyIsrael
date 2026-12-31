import { AnimationMixer, Bone, Vector3 } from 'three'
import { expect, test } from 'vitest'
import { clip, joints } from '../src/rendering/animation'

test.each([-1, 1])('strafe %i alternates planted feet and steps sideways', (direction) => {
  const root = new Bone()
  const bones: Record<string, Bone> = {}
  for (const [name, [parent, x, y, z]] of Object.entries(joints)) {
    const bone = new Bone()
    bone.name = name
    bone.position.set(x, y, z)
    if (parent) {
      const [, px, py, pz] = joints[parent]
      bone.position.sub(new Vector3(px, py, pz))
    }
    const base = bones[parent] ?? root
    base.add(bone)
    bones[name] = bone
  }
  const mixer = new AnimationMixer(root)
  mixer.clipAction(clip('strafe', direction)).play()
  const lead = direction < 0 ? bones.footR : bones.footL
  const trail = direction < 0 ? bones.footL : bones.footR
  const foot = (bone: Bone) => bone.getWorldPosition(new Vector3())
  mixer.setTime(0)
  const start = foot(lead)
  expect(start.y).toBeCloseTo(joints.footL[2])
  expect(foot(trail).y).toBeGreaterThan(start.y + 0.1)
  mixer.setTime(0.25)
  const end = foot(lead)
  expect((end.x - start.x) * direction).toBeGreaterThan(0.35)
  expect(end.y).toBeCloseTo(start.y)
  expect(end.z).toBeCloseTo(start.z)
  mixer.setTime(0.5)
  expect(foot(trail).y).toBeCloseTo(start.y)
  expect(foot(lead).y).toBeGreaterThan(start.y + 0.1)
})
