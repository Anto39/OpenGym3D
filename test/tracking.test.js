import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { phaseAt, angleAt, exercises, pose } from '../src/index.js'

const marks = { start: 1, turn: 3, end: 4 }
test('Descent and ascent can have different durations', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 3.5, 4, 5].map((t) => phaseAt(t, marks)),
    [0, 0, 0.25, 0.5, 0.75, 1, 1],
  )
  assert.throws(() => phaseAt(1, { ...marks, turn: 4 }), RangeError)
  assert.throws(() => phaseAt(NaN, marks), RangeError)
})
test('Angle calculation preserves its inputs and handles degenerate segments', () => {
  const a = new Vector3(2, 1, 0),
    b = new Vector3(1, 1, 0),
    c = new Vector3(1, 2, 0)
  assert.equal(angleAt(a, b, c), 90)
  assert.equal(a.x, 2)
  assert.equal(angleAt(b, b, c), null)
  assert.equal(angleAt(null, b, c), null)
})
test('Exercise IDs are unique and invalid poses are rejected', () => {
  assert.equal(new Set(exercises.map((e) => e.id)).size, exercises.length)
  assert.throws(() => pose('unknown', 0), RangeError)
  assert.throws(() => pose('squat', 1.1), RangeError)
})
test('Knee angle decreases at the bottom of the squat', () => {
  function angle(time) {
    const { hip, knee, ankle } = pose('squat', phaseAt(time, marks)).sides[0]
    return angleAt(hip, knee, ankle)
  }
  assert.ok(angle(3) < angle(1))
  assert.equal(angle(1), angle(4))
})
