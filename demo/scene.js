import * as T from 'three'

export function createScene() {
  const scene = new T.Scene()
  addLighting(scene)
  addGround(scene)
  return scene
}

function addLighting(scene) {
  scene.add(new T.HemisphereLight(0xf5f5f5, 0xf5f5f5, 1.72))
  function addLight(x, y, z, power, color) {
    const light = new T.DirectionalLight(color, power)
    light.position.set(x, y, z)
    scene.add(light)
    return light
  }
  const key = addLight(-3, 7, 4, 2.12, 0xf5f5f5)
  key.castShadow = true
  Object.assign(key.shadow.camera, {
    left: -2,
    right: 2,
    bottom: -2,
    top: 2,
    near: 0.1,
    far: 16,
  })
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.003
  key.shadow.bias = -0.00015
  key.shadow.radius = 4
  addLight(2, 3, -4, 2.16, 0xf5f5f5)
  addLight(3, 1, 2, 0.45, 0xffffff)
}

function addGround(scene) {
  const ground = new T.Mesh(
    new T.PlaneGeometry(14, 14),
    new T.ShadowMaterial({ opacity: 0.14 }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)
  for (const r of [0.98, 1.025]) {
    const ring = new T.Mesh(
      new T.RingGeometry(r, r + 0.005, 144),
      new T.MeshBasicMaterial({
        color: 0x999999,
        transparent: true,
        opacity: 0.55,
      }),
    )
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.001
    scene.add(ring)
  }
  for (let i = 0; i < 48; i++) {
    const tick = new T.Mesh(
      new T.BoxGeometry(0.007, 0.002, i % 6 ? 0.018 : 0.045),
      new T.MeshBasicMaterial({ color: i % 6 ? 0xb3b3b3 : 0x222222 }),
    )
    tick.rotation.y = (i * Math.PI) / 24
    tick.position.set(
      Math.sin(tick.rotation.y),
      0.002,
      Math.cos(tick.rotation.y),
    )
    scene.add(tick)
  }
}

export function positionCamera(
  camera,
  exercise,
  { angle, pitch, zoom, ratio },
) {
  const azimuth = T.MathUtils.degToRad(angle)
  const elevation = T.MathUtils.degToRad(pitch)
  const tall = ['press', 'jack'].includes(exercise.id)
  const span = exercise.equipment === 'barbell' ? 1.22 : 0.99
  const half = Math.max(tall ? 1.26 : 1.13, span / ratio) / zoom
  const mid = tall ? 1.04 : 0.89
  camera.position.set(
    12 * Math.sin(azimuth) * Math.cos(elevation),
    mid + 12 * Math.sin(elevation),
    12 * Math.cos(azimuth) * Math.cos(elevation),
  )
  camera.lookAt(0, mid, 0)
  camera.left = -half * ratio
  camera.right = -camera.left
  camera.top = half
  camera.bottom = -half
  camera.updateProjectionMatrix()
}
