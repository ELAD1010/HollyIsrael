import { AnimationMixer, Bone, Vector3 } from 'three'
import { expect, test } from 'vitest'
import { clip, joints, strikePhase } from '../src/rendering/animation'
import { Fighter, pickupContact } from '../src/combat/fighter'
import { attacks, playerSlash, playerLunge } from '../src/weapons/registry'

function rig(sequence: ReturnType<typeof clip>) {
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
  mixer.clipAction(sequence).play()
  return { mixer, bones }
}
test.each([-1, 1])('strafe %i alternates planted feet and steps sideways', (direction) => {
  const { mixer, bones } = rig(clip('strafe', direction))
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
test.each(['left', 'right', 'heavy'])('the %s punch extends along the aim line at impact', (id) => {
  const { mixer, bones } = rig(clip(id))
  mixer.setTime(0.45)
  const hand = (id === 'left' ? bones.handL : bones.handR).getWorldPosition(new Vector3())
  expect(hand.z).toBeGreaterThan(0.85)
  expect(Math.abs(hand.x)).toBeLessThan(0.23)
})
test.each(['block', 'spray', 'carry'])('%s keeps the upper pose while stepping forward', (id) => {
  const { mixer, bones } = rig(clip(id, 0, 1, 'walk'))
  mixer.setTime(0)
  const start = bones.footR.getWorldPosition(new Vector3())
  const arm = bones.armR.quaternion.clone()
  mixer.setTime(0.35)
  const end = bones.footR.getWorldPosition(new Vector3())
  expect(start.z - end.z).toBeGreaterThan(0.5)
  expect(start.y).toBeCloseTo(joints.footR[2])
  expect(end.y).toBeCloseTo(start.y)
  expect(arm.angleTo(bones.armR.quaternion)).toBeLessThan(0.001)
})

test.each([
  attacks.left,
  attacks.right,
  attacks.upper,
  attacks.heavy,
  attacks.kick,
  attacks.swing,
  playerSlash,
  playerLunge,
])('$animation motion follows contact and recovery', (attack) => {
  const f = new Fighter(0, 'hero', new Vector3(), 0)
  f.swing(attack)
  expect(strikePhase(f)).toBe(0)
  f.age = attack.windup
  expect(strikePhase(f)).toBeCloseTo(0.45)
  f.age += attack.active
  expect(strikePhase(f)).toBeCloseTo(0.59)
  f.age = f.duration
  expect(strikePhase(f)).toBeCloseTo(1)
})
test.each([
  ['pickup', 'hold'],
  ['pickupKnife', 'knife'],
])('%s rises directly into %s', (id, stance) => {
  const pickup = rig(clip(id))
  const hand = () => pickup.bones.handR.getWorldPosition(new Vector3())
  pickup.mixer.setTime(0)
  const start = hand()
  pickup.mixer.setTime(pickupContact)
  const low = hand()
  expect(low.y).toBeLessThan(start.y - 0.5)
  expect(low.z).toBeGreaterThan(0.4)
  pickup.mixer.setTime(0.999)
  const rest = rig(clip(stance))
  rest.mixer.setTime(0)
  expect(hand().distanceTo(rest.bones.handR.getWorldPosition(new Vector3()))).toBeLessThan(0.04)
})
