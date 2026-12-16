import { PoseLandmarker } from '@mediapipe/tasks-vision'
import { measure, makeTrack } from '../src/index.js'

export const modelURL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task'
const hash = '5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1'
async function unpack(id, type) {
  const bytes = Uint8Array.from(
    atob(document.getElementById(id).textContent),
    (c) => c.charCodeAt(0),
  )
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('gzip'))
  return URL.createObjectURL(
    new Blob([await new Response(stream).arrayBuffer()], { type }),
  )
}
async function weights(local, signal) {
  const response =
    local ||
    (await fetch(modelURL, { signal, credentials: 'omit' }).catch(() => null))
  if (!response || response.ok === false)
    throw Error('Download failed. Select a .task file under Offline options.')
  const data = await response.arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  if (
    Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('') !== hash
  )
    throw Error(
      'Select the Pose Landmarker Full v1 model linked under Offline options.',
    )
  return new Uint8Array(data)
}

function wait(video, event, signal) {
  return new Promise((resolve, reject) => {
    function clear() {
      clearTimeout(timer)
      video.removeEventListener(event, ok)
      video.removeEventListener('error', fail)
      signal.removeEventListener('abort', fail)
    }
    function ok() {
      clear()
      resolve()
    }
    function fail() {
      clear()
      reject(
        Error('Unable to play this video. Try an MP4 file encoded with H.264.'),
      )
    }
    const timer = setTimeout(fail, 15000)
    video.addEventListener(event, ok)
    video.addEventListener('error', fail)
    signal.addEventListener('abort', fail)
  })
}

export async function convert(file, local, barbell, progress, signal) {
  if (!globalThis.crypto?.subtle || !globalThis.DecompressionStream)
    throw Error('Open the viewer locally or over HTTPS in a recent browser.')
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  const url = URL.createObjectURL(file)
  let detector, wasmLoaderPath, wasmBinaryPath
  try {
    const ready = wait(video, 'loadeddata', signal)
    video.src = url
    await ready
    const duration = video.duration
    if (!Number.isFinite(duration) || duration < 1 || duration > 60)
      throw Error('Choose a video between 1 and 60 seconds long.')
    progress('Loading pose model…')
    const modelAssetBuffer = await weights(local, signal)
    signal.throwIfAborted()
    wasmLoaderPath = await unpack('mp-loader', 'text/javascript')
    wasmBinaryPath = await unpack('mp-wasm', 'application/wasm')
    detector = await PoseLandmarker.createFromOptions(
      { wasmLoaderPath, wasmBinaryPath },
      {
        baseOptions: { modelAssetBuffer, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numPoses: 1,
      },
    )
    const canvas = document.createElement('canvas')
    const scale = Math.min(
      1,
      960 / Math.max(video.videoWidth, video.videoHeight),
    )
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    const raw = [],
      count = Math.ceil(duration * 15)
    for (let i = 0; i <= count; i++) {
      signal.throwIfAborted()
      const t = (i * duration) / count
      if (i) {
        const done = wait(video, 'seeked', signal)
        video.currentTime = Math.min(t, duration - 0.025)
        await done
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      const r = detector.detectForVideo(canvas, Math.round(t * 1000))
      raw.push(measure(r.landmarks[0], r.worldLandmarks[0]))
      if (i % 4 === 0)
        progress(
          `Analyzing video on this device… ${Math.round((i / count) * 100)}%`,
        )
    }
    return makeTrack(raw, duration, barbell)
  } finally {
    detector?.close()
    video.removeAttribute('src')
    video.load()
    for (const u of [url, wasmLoaderPath, wasmBinaryPath])
      if (u) URL.revokeObjectURL(u)
  }
}
