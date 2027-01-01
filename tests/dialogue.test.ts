import { expect, test } from 'vitest'
import { readdirSync } from 'node:fs'
import { Dialogue, lines, speakers, type LineId } from '../src/missions/dialogue'

test('every caption has a bundled clip and a speaker', () => {
  const files = readdirSync('public/assets/audio/parking').sort()
  expect(files).toEqual(
    Object.keys(lines)
      .map((id) => id + '.mp3')
      .sort(),
  )
  const d = new Dialogue()
  for (const id of Object.keys(lines) as LineId[]) {
    d.say(id)
    expect(d.speaker).toBe(speakers[lines[id].role])
    expect(d.line).toBe(lines[id].words)
    expect(d.life).toBe(lines[id].seconds)
  }
})

test('a driver waits for his friend and a skip clears pending speech', () => {
  const d = new Dialogue()
  d.bark('friend')
  const first = d.cue
  d.afterLine('drive')
  d.tick(d.life - 0.1)
  expect(d.cue).toBe(first)
  d.tick(0.11)
  expect(d.cue?.id).toBe('drive')
  d.bark('friend')
  expect(d.speaker).toBe('הנהג')
  d.afterLine('what')
  d.clear()
  d.tick(5)
  expect(d.line).toBe('')
  expect(d.cue).toBeUndefined()
})

test('three friend lines keep rotating without repetitions or permanent silence', () => {
  const d = new Dialogue()
  const previous: LineId[] = []
  for (let turn = 0; turn < 12; turn++) {
    d.bark('friend')
    expect(d.speaker).toBe('החבר של שלומי')
    const id = d.cue!.id
    expect(previous.slice(-2)).not.toContain(id)
    previous.push(id)
    d.tick(6)
  }
})
