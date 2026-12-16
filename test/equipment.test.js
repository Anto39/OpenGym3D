import assert from 'node:assert/strict'
import test from 'node:test'
import { OrthographicCamera, Scene } from 'three'
import { exercises, mannequin } from '../src/index.js'
import { positionCamera } from '../demo/scene.js'

test('Dumbbells follow the exercise when display labels change', () => {
  const model = mannequin(new Scene())
  const weights = model.root.getObjectsByProperty('name', 'dumbbell')
  assert.equal(weights.length, 2)

  for (const exercise of exercises) {
    model.animate(0.5, { ...exercise, gear: '' })
    const expected = ['press', 'curl', 'lateral', 'fly'].includes(exercise.id)
    for (const weight of weights)
      assert.equal(weight.visible, expected, exercise.id)
  }
})

test('A simulated barbell gets the same portrait framing as a back squat', () => {
  const camera = new OrthographicCamera()
  const view = { angle: 0, pitch: 10, zoom: 1, ratio: 0.6 }
  const squat = exercises.find(({ id }) => id === 'squat')
  positionCamera(camera, squat, view)
  const width = camera.right
  positionCamera(camera, { ...squat, gear: 'Simulated barbell' }, view)
  assert.equal(camera.right, width)
  assert.ok(width > 1.1)
})
