import { sampleTrack } from './capture.js'
import { Vector3 as V } from 'three'
import { squat } from './motion.js'

const gearLabels = {
  barbell: 'Barbell',
  dumbbells: 'Dumbbells',
  bodyweight: 'Bodyweight',
}

export const exercises = [
  ['squat', 'Back squat', 'barbell'],
  ['rdl', 'Romanian deadlift', 'barbell'],
  ['row', 'Bent-over row', 'barbell'],
  ['press', 'Shoulder press', 'dumbbells'],
  ['curl', 'Biceps curl', 'dumbbells'],
  ['lateral', 'Lateral raise', 'dumbbells'],
  ['fly', 'Bent-over reverse fly', 'dumbbells'],
  ['calf', 'Standing calf raise', 'bodyweight'],
  ['march', 'Alternating knee raises', 'bodyweight'],
  ['jack', 'Jumping jack', 'bodyweight'],
].map(([id, name, equipment]) => ({
  id,
  name,
  equipment,
  gear: gearLabels[equipment],
}))

const { sin, cos, sqrt, PI } = Math
const point = (...args) => new V(...args)
const offset = (p, ...args) => p.clone().add(point(...args))

export function pose(id, phase, compact = false, track = null) {
  if (!exercises.some((e) => e.id === id))
    throw new RangeError('Unknown exercise')
  if (!Number.isFinite(phase) || phase < 0 || phase > 1)
    throw new RangeError('Phase must be between 0 and 1')
  if (track && (compact || id !== 'squat'))
    throw new RangeError('Track requires the standard squat model')
  const t = phase * 2 * PI,
    u = (1 - cos(t)) / 2
  const width = compact ? 0.177 : 0.209
  const hipX = compact ? 0.116 : 0.098
  const hinge = id === 'rdl' ? u : ['row', 'fly'].includes(id) ? 0.94 : 0
  const jump = id === 'jack' ? u : 0
  const lift = id === 'jack' ? 0.087 * sin(t) ** 2 : 0
  const roll = id === 'calf' ? 0.58 * u : 0
  const ankleX =
    id === 'squat' ? 0.236 : id === 'jack' ? 0.115 + 0.32 * jump : 0.157
  const ankleY = lift + 0.083 * cos(roll) + 0.157 * sin(roll)
  const ankleZ = 0.157 * (1 - cos(roll)) + 0.083 * sin(roll)
  const landing = id === 'jack' ? 0.087 * cos(t) ** 6 : 0
  const kneeX = (ankleX + hipX) / 2,
    kneeZ = ankleZ + 0.019 + 0.023 * hinge + landing
  const kneeY =
    ankleY + sqrt(0.446 ** 2 - (ankleX - kneeX) ** 2 - (kneeZ - ankleZ) ** 2)
  const hipZ = kneeZ - 0.033 - 0.258 * hinge - 1.82 * landing
  const hipY =
    kneeY + sqrt(0.459 ** 2 - (kneeX - hipX) ** 2 - (hipZ - kneeZ) ** 2)
  const base =
    id === 'squat'
      ? track
        ? sampleTrack(track, phase)
        : squat(phase, compact)
      : {
          hipY,
          hipZ,
          kneeY,
          kneeZ,
          kneeX,
          tilt: 0.027 + 1.17 * hinge + 2.1 * landing,
        }
  const { tilt } = base
  // Rotate torso-relative offsets around the hips.
  const world = (x, y, z) =>
    point(
      x,
      base.hipY + y * cos(tilt) - z * sin(tilt),
      base.hipZ + y * sin(tilt) + z * cos(tilt),
    )
  const torso = world(0, 0, 0)
  let bar = null
  if (id === 'squat') bar = world(0, 0.544, -0.086)
  if (id === 'rdl')
    bar = point(
      0,
      world(0, 0.478, 0).y -
        sqrt(
          0.59 ** 2 -
            (0.155 - world(0, 0.478, 0).z) ** 2 -
            (0.287 - width) ** 2,
        ),
      0.155,
    )
  if (id === 'row')
    bar = world(0, 0.478, 0).add(point(0, -0.58 + 0.31 * u, 0.013 - 0.166 * u))

  const sides = [-1, 1].map((s) => {
    const hip = world(s * hipX, 0, 0)
    let ankle = point(s * ankleX, ankleY, ankleZ),
      knee = point(s * base.kneeX, base.kneeY, base.kneeZ)
    const step = Math.max(0, s * sin(t)) ** 2
    if (id === 'march' && step > 0) {
      const a = Math.atan2(kneeZ - hipZ, hipY - kneeY) + 1.58 * step
      knee = offset(
        hip,
        s * (kneeX - hipX),
        -sqrt(0.459 ** 2 - (kneeX - hipX) ** 2) * cos(a),
        sqrt(0.459 ** 2 - (kneeX - hipX) ** 2) * sin(a),
      )
      ankle = offset(
        knee,
        s * (ankleX - kneeX),
        -sqrt(0.446 ** 2 - (ankleX - kneeX) ** 2 - 0.019 ** 2),
        -0.019,
      )
    }
    const shoulder = world(s * width, 0.478, 0)
    let elbow,
      hand,
      yaw = PI / 2
    if (bar || id === 'press') {
      hand = bar
        ? offset(bar, s * (id === 'squat' ? 0.445 : 0.287), 0, 0)
        : offset(
            shoulder,
            s * (0.29 - 0.235 * u),
            0.114 + 0.47 * u,
            0.13 - 0.106 * u,
          )
      yaw = 0
      const axis = hand.clone().sub(shoulder),
        d = axis.length()
      axis.normalize()
      // The pole selects the direction of the elbow bend around the arm axis.
      const pole =
        id === 'squat'
          ? point(s * 0.25, -1, -0.56)
          : id === 'press'
            ? point(s * 0.45, -1, 0.25)
            : point(s * 0.16, 0, -1)
      const l = (0.294 ** 2 - 0.3 ** 2 + d * d) / (2 * d)
      elbow = shoulder
        .clone()
        .addScaledVector(axis, l)
        .addScaledVector(
          pole.projectOnPlane(axis).normalize(),
          sqrt(Math.max(0, 0.294 ** 2 - l * l)),
        )
    } else if (id === 'curl') {
      const a = 0.19 + 2.25 * u
      elbow = offset(shoulder, s * 0.105, -0.274, 0.018)
      hand = offset(elbow, s * 0.04, -0.297 * cos(a), 0.297 * sin(a))
      yaw = 0
    } else if (id === 'march') {
      const a = -s * sin(t) * 0.72
      elbow = offset(shoulder, s * 0.08, -0.283 * cos(a), 0.283 * sin(a))
      hand = offset(elbow, 0, 0.3 * sin(a), 0.3 * cos(a))
    } else {
      const a =
        id === 'jack' ? 0.21 + 2.65 * u : id === 'calf' ? 0.19 : 0.25 + 1.3 * u
      const b = id === 'fly' ? 0.32 : 0.17
      elbow = offset(shoulder, s * 0.294 * sin(a), -0.294 * cos(a), 0)
      hand = offset(
        elbow,
        s * 0.3 * sin(a) * cos(b),
        -0.3 * cos(a) * cos(b),
        0.3 * sin(b),
      )
    }
    return {
      s,
      ankle,
      knee,
      hip,
      shoulder,
      elbow,
      hand,
      yaw,
      roll: roll + (id === 'march' ? 0.18 * step : 0),
    }
  })
  if (track && !track.barbell) {
    bar = null
    for (const limb of sides) {
      limb.elbow = offset(limb.shoulder, 0, -0.08, 0.283)
      limb.hand = offset(limb.elbow, 0, 0.08, 0.289)
      limb.yaw = 0
    }
  }
  return { torso, tilt, head: world(0, 0.699, 0.012), bar, sides }
}
