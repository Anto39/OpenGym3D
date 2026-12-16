import * as T from 'three'
import { pose } from './exercises.js'
const up = new T.Vector3(0, 1, 0)
const material = (color, roughness = 0.72, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })
const chalk = material(0xc4c4c4, 0.6)
const steel = material(0xaaaaaa, 0.33, 0.42),
  rubber = material(0x393939),
  hub = material(0x242424)

function group(root, x = 0, y = 0, z = 0) {
  const node = new T.Group()
  node.position.set(x, y, z)
  root.add(node)
  return node
}

function mesh(root, geometry, material, x = 0, y = 0, z = 0) {
  const node = new T.Mesh(geometry, material)
  node.position.set(x, y, z)
  node.castShadow = true
  node.receiveShadow = true
  root.add(node)
  return node
}

function ball(root, material, x, y, z, radiusX, radiusY, radiusZ) {
  const node = mesh(root, new T.SphereGeometry(1, 32, 24), material, x, y, z)
  node.scale.set(radiusX, radiusY, radiusZ)
  return node
}

// Each cross section is [height, half width, half depth, forward offset].
function shape(root, m, sections) {
  const vertices = [],
    faces = [],
    n = 48
  sections.forEach(([y, w, d, z = 0], j) => {
    for (let i = 0; i < n; i++) {
      const t = (i * 2 * Math.PI) / n
      vertices.push(w * Math.cos(t), y, z + d * Math.sin(t))
      const k = j * n + i,
        l = j * n + ((i + 1) % n)
      if (j) faces.push(k - n, k, l, l, l - n, k - n)
    }
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return mesh(root, geo, m)
}

function cylinder(root, m, r, length, y = 0) {
  return mesh(root, new T.CylinderGeometry(r, r, length, 64), m, 0, y, 0)
}

function place(segment, a, b) {
  const direction = b.clone().sub(a)
  segment.position.copy(a)
  segment.scale.y = direction.length()
  segment.quaternion.setFromUnitVectors(up, direction.normalize())
}

function barbell(root) {
  const bar = group(root)
  const shaft = group(bar)
  shaft.rotation.z = -Math.PI / 2
  cylinder(shaft, steel, 0.016, 2.14)
  for (const sign of [-1, 1]) {
    cylinder(shaft, steel, 0.025, 0.366, sign * 0.91)
    cylinder(shaft, hub, 0.045, 0.052, sign * 0.715)
    const disc = group(bar, sign * 0.79, 0, 0)
    disc.rotation.z = (-sign * Math.PI) / 2
    shape(disc, rubber, [
      [-0.044, 0, 0],
      [-0.044, 0.209, 0.209],
      [-0.042, 0.217, 0.217],
      [-0.035, 0.225, 0.225],
      [0.035, 0.225, 0.225],
      [0.042, 0.217, 0.217],
      [0.044, 0.209, 0.209],
      [0.044, 0, 0],
    ])
    for (const s of [-1, 1]) {
      cylinder(disc, hub, 0.15, 0.007, s * 0.045)
      cylinder(disc, steel, 0.065, 0.01, s * 0.05)
      cylinder(disc, rubber, 0.044, 0.014, s * 0.055)
    }
    cylinder(shaft, steel, 0.029, 0.021, sign * 1.083)
  }
  return bar
}

export function mannequin(scene, markers = false) {
  const root = group(scene),
    bar = barbell(root)
  const shell = markers ? material(0x666666) : chalk
  const joint = material(markers ? 0x191919 : 0x2c2c2c)
  const trunk = group(root)
  if (markers) {
    cylinder(trunk, shell, 0.017, 0.48, 0.24)
    for (const [y, r] of [
      [0.478, 0.209],
      [0, 0.098],
    ]) {
      const axis = group(trunk, 0, y)
      axis.rotation.z = Math.PI / 2
      cylinder(axis, shell, 0.017, 2 * r)
    }
  } else {
    shape(trunk, shell, [
      [0.092, 0, 0],
      [0.104, 0.118, 0.09],
      [0.15, 0.125, 0.097],
      [0.43, 0.194, 0.113],
      [0.494, 0.174, 0.098],
      [0.54, 0.083, 0.064],
      [0.542, 0, 0],
    ])
    ball(trunk, shell, 0, 0, 0, 0.15, 0.088, 0.098)
    cylinder(trunk, joint, 0.075, 0.08, 0.092)
  }
  cylinder(trunk, joint, markers ? 0.015 : 0.043, 0.15, 0.55)
  const head = group(root)
  const size = markers ? 0.06 : 0.105
  ball(head, shell, 0, 0, 0, size, size * 1.15, size)
  // The notch marks the direction the head faces.
  ball(head, joint, 0, 0, size * 0.94, size * 0.33, size * 0.08, size * 0.09)
  function segment(radius) {
    const node = group(root)
    const r = markers ? 0.015 : radius
    const end = r * 0.82
    shape(node, shell, [
      [0.035, 0, 0],
      [0.075, end, end],
      [0.19, r, r],
      [0.82, end, end],
      [0.93, end * 0.85, end * 0.85],
      [0.96, 0, 0],
    ])
    return node
  }
  const sides = [-1, 1].map(() => {
    const foot = group(root),
      hand = group(root),
      weight = group(hand)
    shape(foot, shell, [
      [0, 0, 0, 0.05],
      [0.003, 0.056, 0.13, 0.05],
      [0.038, 0.056, 0.13, 0.05],
      [0.087, 0.042, 0.06],
      [0.09, 0, 0],
    ])
    weight.name = 'dumbbell'
    weight.rotation.z = Math.PI / 2
    cylinder(weight, steel, 0.015, 0.31)
    for (const sign of [-1, 1]) {
      cylinder(weight, rubber, 0.085, 0.068, sign * 0.112)
      cylinder(weight, hub, 0.06, 0.008, sign * 0.148)
    }
    const points = {}
    for (const [key, r] of Object.entries({
      ankle: 0.04,
      knee: 0.054,
      hip: 0.055,
      shoulder: 0.064,
      elbow: 0.042,
      hand: 0.048,
    })) {
      const radius = markers ? 0.032 : r
      points[key] = ball(root, joint, 0, 0, 0, radius, radius, radius)
    }
    return {
      points,
      foot,
      hand,
      weight,
      shin: segment(0.053),
      leg: segment(0.074),
      arm: segment(0.055),
      forearm: segment(0.043),
    }
  })
  return {
    root,
    animate(phase, exercise) {
      const frame = pose(exercise.id, phase, false, exercise.track)
      trunk.position.copy(frame.torso)
      trunk.rotation.x = frame.tilt
      bar.visible = !!frame.bar
      if (frame.bar) bar.position.copy(frame.bar)
      head.position.copy(frame.head)
      head.rotation.x = frame.tilt * 0.59
      sides.forEach(
        ({ points, foot, hand, weight, leg, shin, arm, forearm }, i) => {
          const p = frame.sides[i]
          for (const [key, node] of Object.entries(points))
            node.position.copy(p[key])
          foot.rotation.set(
            p.roll,
            exercise.id === 'squat' ? p.s * 0.319 : 0,
            0,
          )
          foot.position
            .copy(p.ankle)
            .sub(new T.Vector3(0, 0.083, 0).applyQuaternion(foot.quaternion))
          place(shin, p.ankle, p.knee)
          place(leg, p.knee, p.hip)
          hand.position.copy(p.hand)
          hand.rotation.y = p.yaw
          weight.visible = exercise.equipment === 'dumbbells'
          place(arm, p.shoulder, p.elbow)
          place(forearm, p.elbow, p.hand)
        },
      )
    },
  }
}
