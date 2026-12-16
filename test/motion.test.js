import test from 'node:test'
import assert from 'node:assert/strict'
import { exercises, pose } from '../src/exercises.js'
import { squat } from '../src/motion.js'

function close(value, expected) {
  assert.ok(Math.abs(value - expected) < 1e-8, `${value} ≠ ${expected}`)
}

for (const compact of [false, true]) {
  const model = compact ? 'Compact' : 'Standard'
  test(`${model} squat loops and the knees move outward at depth`, () => {
    const start = squat(0, compact)
    const bottom = squat(0.5, compact)
    assert.deepEqual(start, squat(1, compact))
    assert.ok(bottom.hipY < bottom.kneeY)
    assert.ok(bottom.kneeX > start.kneeX)
  })
  test(`${model} squat preserves leg lengths and bar alignment`, () => {
    for (let i = 0; i <= 1000; i++) {
      const { hipX, hipY, hipZ, kneeX, kneeY, kneeZ, tilt } = squat(
        i / 1000,
        compact,
      )
      close(Math.hypot(kneeX - 0.236, kneeY - 0.083, kneeZ), 0.446)
      close(Math.hypot(hipX - kneeX, hipY - kneeY, hipZ - kneeZ), 0.459)
      close(hipZ + 0.544 * Math.sin(tilt) - 0.086 * Math.cos(tilt), 0.034)
    }
  })
}

for (const { id, name, equipment } of exercises) {
  test(`${name} loops and preserves limb lengths on both models`, () => {
    for (const compact of [true, false]) {
      const start = pose(id, 0, compact)
      let range = 0
      for (let i = 0; i <= 200; i++) {
        const frame = pose(id, i / 200, compact)
        assert.equal(Boolean(frame.bar), equipment === 'barbell')
        frame.sides.forEach((side, j) => {
          const { ankle, knee, hip, shoulder, elbow, hand } = side
          close(ankle.distanceTo(knee), 0.446)
          close(knee.distanceTo(hip), 0.459)
          assert.ok(Math.abs(shoulder.distanceTo(elbow) - 0.294) < 0.001)
          assert.ok(Math.abs(elbow.distanceTo(hand) - 0.3) < 0.001)
          if (frame.bar) {
            close(frame.bar.y, hand.y)
            close(frame.bar.z, hand.z)
          }
          for (const key of [
            'ankle',
            'knee',
            'hip',
            'shoulder',
            'elbow',
            'hand',
          ]) {
            const delta = side[key].distanceTo(start.sides[j][key])
            range = Math.max(range, delta)
            if (i === 200) close(delta, 0)
          }
        })
      }
      assert.ok(range > 0.05)
    }
  })
}
