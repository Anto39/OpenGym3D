// Three timestamps in seconds, annotated on one repetition of a video.
// The clock can advance, pause or seek. Outside the interval we hold the pose.
export function phaseAt(time, { start, turn, end }) {
  if (
    ![time, start, turn, end].every(Number.isFinite) ||
    start < 0 ||
    start >= turn ||
    turn >= end
  )
    throw new RangeError('Expected finite times and 0 <= start < turn < end')
  if (time <= start) return 0
  if (time >= end) return 1
  if (time <= turn) return (0.5 * (time - start)) / (turn - start)
  return 0.5 + (0.5 * (time - turn)) / (end - turn)
}

// Interior angle in degrees. Missing or degenerate segments have no angle.
export function angleAt(a, center, b) {
  if (!a || !center || !b) return null
  const u = a.clone().sub(center),
    v = b.clone().sub(center)
  const length = u.length() * v.length()
  if (!Number.isFinite(length) || length < 1e-10) return null
  return (
    (Math.acos(Math.max(-1, Math.min(1, u.dot(v) / length))) * 180) / Math.PI
  )
}
