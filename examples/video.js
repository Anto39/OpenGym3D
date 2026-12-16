import { angleAt, phaseAt, pose } from '../src/index.js'

// Sample timestamps in seconds. Replace them with your annotations.
// In a browser, pass video.currentTime to sampleSquat().
export function sampleSquat(time, marks) {
  const phase = phaseAt(time, marks)
  const frame = pose('squat', phase)
  const { hip, knee, ankle } = frame.sides[0]
  return { phase, barHeight: frame.bar.y, kneeAngle: angleAt(hip, knee, ankle) }
}
