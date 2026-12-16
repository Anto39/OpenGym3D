// Coordinates in metres, +Y up, +Z forward. Phase runs from 0 to 1.
export function squat(phase, compact = false) {
  const depth = (1 - Math.cos(phase * 2 * Math.PI)) / 2
  const hipX = compact ? 0.116 : 0.098
  const kneeX = 0.178 + depth * 0.134
  const kneeZ = 0.016 + depth * 0.252
  const kneeY =
    0.083 + Math.sqrt(0.446 ** 2 - (kneeX - 0.236) ** 2 - kneeZ ** 2)
  const r = Math.sqrt(0.459 ** 2 - (kneeX - hipX) ** 2)
  const angle = 0.055 + 1.72 * depth
  const hipZ = kneeZ - r * Math.sin(angle)
  const hipY = kneeY + r * Math.cos(angle)
  // A level bar stays over the middle of the foot.
  const tilt =
    Math.asin((0.034 - hipZ) / Math.hypot(0.544, 0.086)) +
    Math.atan2(0.086, 0.544)
  return { depth, hipX, hipY, hipZ, kneeX, kneeY, kneeZ, tilt }
}
