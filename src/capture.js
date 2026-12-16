const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))
const median = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)]

// MediaPipe pairs each left landmark with the right landmark at the next index.
export function measure(points, world) {
  if (!points || !world) return null
  const sides = [0, 1].filter((i) =>
    [11, 23, 25, 27].every((k) => {
      const p = points[k + i]
      return (
        p && p.visibility >= 0.45 && p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1
      )
    }),
  )
  if (!sides.length) return null
  const mean = (f) => sides.reduce((a, i) => a + f(i), 0) / sides.length
  const height = mean((i) => points[27 + i].y - points[23 + i].y)
  const lean = mean((i) => {
    const a = world[11 + i],
      b = world[23 + i]
    return Math.atan2(Math.hypot(a.x - b.x, a.z - b.z), b.y - a.y)
  })
  const spread =
    Math.hypot(world[25].x - world[26].x, world[25].z - world[26].z) / 2
  if (![height, lean, spread].every(Number.isFinite) || height <= 0) return null
  return [
    height,
    clamp(lean, 0, 1.2),
    sides.length === 2 ? clamp(spread, 0.11, 0.37) : null,
  ]
}

export function makeTrack(raw, duration, barbell = true) {
  if (!Number.isFinite(duration) || duration < 1 || duration > 60)
    throw Error('Track duration must be between 1 and 60 seconds.')
  const rows = raw.filter(Boolean)
  if (rows.length < 12 || rows.length < raw.length * 0.75)
    throw Error(
      'Too few poses detected. Keep the whole body in view, including both feet.',
    )
  const step = duration / (raw.length - 1)
  const filled = raw.slice()
  for (let i = 0; i < raw.length; ) {
    if (raw[i]) {
      i++
      continue
    }
    const start = i
    while (i < raw.length && !raw[i]) i++
    if ((i - start) * step > 0.55)
      throw Error(
        'Tracking lost for more than 0.55 seconds. Keep the whole body in view.',
      )
    const left = raw[start - 1] ?? raw[i],
      right = raw[i] ?? left
    for (let j = start; j < i; j++)
      filled[j] = left.map((v, k) =>
        v == null || right[k] == null
          ? null
          : v + ((right[k] - v) * (j - start + 1)) / (i - start + 1),
      )
  }
  const radius = Math.max(1, Math.round(0.1 / step))
  const filtered = filled.map((row, i) =>
    row.map((_, j) => {
      const values = filled
        .slice(Math.max(i - radius, 0), i + radius + 1)
        .map((p) => p[j])
        .filter(Number.isFinite)
      return values.length ? median(values) : null
    }),
  )
  // The tallest 10% of samples set the standing height and neutral torso angle.
  const standing = [...filtered]
    .sort((a, b) => b[0] - a[0])
    .slice(0, Math.max(2, Math.ceil(filtered.length * 0.1)))
  const full = median(standing.map((r) => r[0])),
    neutral = median(standing.map((r) => r[1]))
  if (full < 0.12)
    throw Error('Move the camera closer so the person fills more of the frame.')
  const frames = filtered.map(([height, lean, width], i) => {
    const depth = clamp(1 - height / full, 0, 0.82)
    const tilt = clamp(0.18 + (lean - neutral) * 0.7 + depth * 0.32, 0.07, 1.06)
    const spread = width == null ? 0.18 + 0.13 * depth : width
    return [depth, tilt, spread].map((value, k) => {
      const prev = filtered[Math.max(0, i - 1)],
        next = filtered[Math.min(filtered.length - 1, i + 1)]
      // Reduce jitter in the normalized hip trace.
      if (k === 0)
        value =
          0.5 * value +
          0.25 * clamp(1 - prev[0] / full, 0, 0.82) +
          0.25 * clamp(1 - next[0] / full, 0, 0.82)
      return +value.toFixed(5)
    })
  })
  const clip = {
    format: 'opengym3d-squat-v1',
    duration,
    barbell,
    frames,
    detected: rows.length,
  }
  validateTrack(clip)
  if (!repetitions(clip).length)
    throw Error('No complete squat detected. Start and finish standing.')
  return clip
}

export function validateTrack(t) {
  const valid =
    t?.format === 'opengym3d-squat-v1' &&
    typeof t.barbell === 'boolean' &&
    (t.depthCm === undefined ||
      (Number.isInteger(t.depthCm) && Math.abs(t.depthCm) <= 12)) &&
    Number.isFinite(t.duration) &&
    t.duration >= 1 &&
    t.duration <= 60 &&
    Array.isArray(t.frames) &&
    t.frames.length >= 12 &&
    t.frames.length <= 1000 &&
    Number.isInteger(t.detected) &&
    t.detected >= 0 &&
    t.detected <= t.frames.length &&
    t.frames.every(
      (r) =>
        Array.isArray(r) &&
        r.length === 3 &&
        r.every(Number.isFinite) &&
        r[0] >= 0 &&
        r[0] <= 0.82 &&
        r[1] >= 0 &&
        r[1] <= 1.06 &&
        r[2] >= 0.1 &&
        r[2] <= 0.37,
    )
  if (!valid) throw Error('Invalid OpenGym3D motion track.')
  return t
}

export function repetitions({ frames, duration }) {
  const reps = []
  let start = null,
    low = null
  for (let i = 0; i < frames.length; i++) {
    const d = frames[i][0]
    if (d < 0.105) {
      if (low !== null && ((i - start) * duration) / (frames.length - 1) > 0.45)
        reps.push(+((low * duration) / (frames.length - 1)).toFixed(2))
      low = null
      start = i
    } else if (
      start !== null &&
      d > 0.23 &&
      (low === null || d > frames[low][0])
    )
      low = i
  }
  return reps
}

// Symmetric weights avoid introducing a playback delay. Blend lean and
// stance over a wider window to suppress jumps when visibility changes.
function smoothChannel(frames, cursor, channel, sigma) {
  const start = Math.max(0, Math.floor(cursor - 4 * sigma))
  const end = Math.min(frames.length - 1, Math.ceil(cursor + 4 * sigma))
  let sum = 0,
    weight = 0
  for (let i = start; i <= end; i++) {
    const w = Math.exp(-0.5 * ((i - cursor) / sigma) ** 2)
    sum += w * frames[i][channel]
    weight += w
  }
  return sum / weight
}

export function sampleTrack({ frames, duration, depthCm = 0 }, phase) {
  const cursor = clamp(phase, 0, 1) * (frames.length - 1)
  const rate = (frames.length - 1) / duration
  const drop = smoothChannel(frames, cursor, 0, Math.max(0.65, rate * 0.045))
  const sigma = Math.max(0.8, rate * 0.11)
  const tilt = smoothChannel(frames, cursor, 1, sigma)
  const kneeX = smoothChannel(frames, cursor, 2, sigma)
  // Fade in the correction during descent, keeping standing height intact.
  const u = clamp((drop - 0.1) / 0.45, 0, 1)
  const depth = clamp(drop + (depthCm / 89.3) * u * u * (3 - 2 * u), 0, 0.82)
  // Anchor ankles and infer hip offset from torso lean, then intersect
  // the shin and thigh circles in the sagittal plane.
  const shin = Math.sqrt(0.446 ** 2 - (kneeX - 0.236) ** 2)
  const thigh = Math.sqrt(0.459 ** 2 - (kneeX - 0.098) ** 2)
  const hipZ = 0.034 - 0.544 * Math.sin(tilt) + 0.086 * Math.cos(tilt)
  const dy = Math.min(
    0.893 * (1 - depth),
    Math.sqrt((shin + thigh - 0.0001) ** 2 - hipZ ** 2),
  )
  const d = Math.hypot(dy, hipZ)
  const along = (shin ** 2 - thigh ** 2 + d * d) / (2 * d)
  const across = Math.sqrt(Math.max(0, shin ** 2 - along ** 2))
  return {
    hipY: 0.083 + dy,
    hipZ,
    kneeX,
    kneeY: 0.083 + (along * dy - across * hipZ) / d,
    kneeZ: (along * hipZ + across * dy) / d,
    tilt,
  }
}
