import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  measure,
  makeTrack,
  sampleTrack,
  repetitions,
  validateTrack,
  pose,
} from '../src/index.js'

function samples() {
  return Array.from({ length: 121 }, (_, i) => {
    const d = Math.sin((Math.PI * i) / 60) ** 2
    return [0.4 - 0.26 * d, 0.12 + 0.36 * d, 0.17 + 0.1 * d]
  })
}
test('Two complete squats survive serialization and keep their original cadence', () => {
  const clip = makeTrack(samples(), 8)
  assert.deepEqual(clip, validateTrack(JSON.parse(JSON.stringify(clip))))
  const times = repetitions(clip)
  assert.equal(times.length, 2)
  assert.ok(Math.abs(times[0] - 2) < 0.15 && Math.abs(times[1] - 6) < 0.15)
  assert.ok(sampleTrack(clip, 0.25).hipY < sampleTrack(clip, 0).hipY - 0.5)
  for (let i = 0; i <= 200; i++) {
    const f = pose('squat', i / 200, false, clip)
    for (const side of f.sides) {
      assert.ok(Math.abs(side.hip.distanceTo(side.knee) - 0.459) < 1e-8)
      assert.ok(Math.abs(side.ankle.distanceTo(side.knee) - 0.446) < 1e-8)
      assert.equal(side.ankle.y, 0.083)
      assert.equal(side.hand.y, f.bar.y)
    }
  }
})
test('Depth, lean and knee spread respond to the source independently', () => {
  const a = samples(),
    b = samples()
  for (let i = 20; i <= 40; i++) {
    b[i][0] += 0.08
    b[i][1] -= 0.2
    b[i][2] -= 0.06
  }
  const f = sampleTrack(makeTrack(a, 8), 0.25),
    g = sampleTrack(makeTrack(b, 8), 0.25)
  assert.ok(f.hipY < g.hipY && f.tilt > g.tilt && f.kneeX > g.kneeX)
})
test('Missing frames, tracking failure and invalid imports', () => {
  const a = samples()
  a[15] = null
  assert.equal(makeTrack(a, 8).detected, 120)
  assert.throws(() => makeTrack(a.fill(null, 10, 22), 8))
  assert.throws(() => makeTrack(Array(61).fill([0.5, 0.1, 0.18]), 4))
  const clip = makeTrack(samples(), 8, false)
  assert.equal(pose('squat', 0.25, false, clip).bar, null)
  assert.throws(() => validateTrack({ ...clip, duration: Infinity }))
  assert.throws(() =>
    validateTrack({ ...clip, frames: Array(30).fill([0, 2, 3]) }),
  )
  assert.throws(() => pose('row', 0.5, false, clip))
})
test('An occluded side is discarded', () => {
  const p = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.4,
    z: 0,
    visibility: 0,
  }))
  for (const k of [11, 23, 25, 27]) p[k].visibility = 0.9
  p[27].y = 0.8
  assert.deepEqual(measure(p, p), [0.4, 0, null])
  p[23].visibility = 0
  assert.equal(measure(p, p), null)
  assert.equal(measure(null, null), null)
})

test('Depth correction affects the bottom without moving the standing pose', () => {
  const clip = makeTrack(samples(), 8)
  const deeper = validateTrack({ ...clip, depthCm: 8 })
  assert.deepEqual(sampleTrack(clip, 0), sampleTrack(deeper, 0))
  assert.deepEqual(repetitions(clip), repetitions(deeper))
  const drop = sampleTrack(clip, 0.25).hipY - sampleTrack(deeper, 0.25).hipY
  assert.ok(Math.abs(drop - 0.08) < 1e-6)
  for (const depthCm of [-13, 13, null, '8', NaN])
    assert.throws(() => validateTrack({ ...clip, depthCm }))
})

test('A sudden tracking change near the bottom is spread across frames', () => {
  const clip = makeTrack(samples(), 8)
  clip.frames = clip.frames.map((_, i) =>
    i < 30 ? [0.56, 0.5, 0.26] : [0.56, 0.61, 0.23],
  )
  const before = sampleTrack(clip, 29 / 120)
  const after = sampleTrack(clip, 30 / 120)
  assert.ok(Math.abs(after.hipZ - before.hipZ) < 0.02)
  assert.ok(Math.abs(after.kneeX - before.kneeX) < 0.01)
})
