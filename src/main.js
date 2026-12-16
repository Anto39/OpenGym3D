import { convert, modelURL } from './detect.js'
import { validateTrack, repetitions } from './capture.js'
import { exercises } from './exercises.js'
import * as T from 'three'
import { mannequin } from './model.js'
import { createScene, positionCamera } from './scene.js'

const $ = (selector) => document.querySelector(selector)
const canvas = $('canvas')
const slider = $('input[type=range]')

let renderer
try {
  renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
} catch (error) {
  $('.hint').textContent =
    'This viewer requires a browser with WebGL 2 support.'
  throw error
}
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const scene = createScene()
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 65)
const models = [mannequin(scene), mannequin(scene, true)]
const viewButtons = document.querySelectorAll('nav button[data-angle]')
let mode = 0,
  phase = 0.28,
  playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
let speed = 1,
  angle = -45,
  pitch = 10,
  zoom = 1,
  spin = false,
  dirty = true,
  last = 0
const { clamp, euclideanModulo } = T.MathUtils
const picker = $('#exercise')
let current = exercises[0]
const library = [...exercises]
for (const exercise of exercises)
  picker.add(new Option(exercise.name, exercise.id))
const depthPicker = $('#depth')
for (let cm = -12; cm <= 12; cm++) {
  const label = cm === 0 ? 'Estimated' : `${cm > 0 ? '+' : ''}${cm} cm`
  depthPicker.add(new Option(label, cm))
}
depthPicker.onchange = () => {
  if (!current.track) return
  current.track.depthCm = Number(depthPicker.value)
  dirty = true
}

function trackSummary(track) {
  const count = repetitions(track).length
  const reps = count === 1 ? '1 rep' : `${count} reps`
  return `${reps} · ${track.detected}/${track.frames.length} poses detected · Estimated 3D motion`
}

function choose(index) {
  picker.selectedIndex = euclideanModulo(index, library.length)
  current = library[picker.selectedIndex]
  const { track, gear } = current
  $('#name').textContent = current.name
  $('#tools').hidden = !track
  depthPicker.value = track?.depthCm ?? 0
  $('#summary').textContent = track ? trackSummary(track) : ''
  const number = String(picker.selectedIndex + 1).padStart(2, '0')
  $('#gear').textContent =
    `${number} / ${library.length} · ${gear.toUpperCase()}`
  dirty = true
}
picker.onchange = () => choose(picker.selectedIndex)
$('#prev').onclick = () => choose(picker.selectedIndex - 1)
$('#next').onclick = () => choose(picker.selectedIndex + 1)
const requested = new URLSearchParams(location.search).get('exercise')
const initialIndex = exercises.findIndex(({ id }) => id === requested)
choose(Math.max(0, initialIndex))

function updateControls() {
  $('#playIcon').style.display = playing ? 'none' : ''
  $('#pauseIcon').style.display = playing ? '' : 'none'
  $('#play').ariaLabel = playing ? 'Pause' : 'Play'
  $('#spin').setAttribute('aria-pressed', spin)
  models.forEach(({ root }, i) => {
    root.visible = mode === i
    $(i ? '#joints' : '#solid').setAttribute('aria-pressed', root.visible)
  })
  dirty = true
}

function setView(azimuth, elevation = 10) {
  angle = azimuth
  pitch = clamp(elevation, 2, 46)
  spin = false
  updateControls()
}

function scale(factor) {
  zoom = clamp(zoom * factor, 0.68, 2.6)
  dirty = true
}
$('#solid').onclick = () => {
  mode = 0
  updateControls()
}
$('#joints').onclick = () => {
  mode = 1
  updateControls()
}
$('#spin').onclick = () => {
  spin = !spin
  updateControls()
}
$('#play').onclick = () => {
  playing = !playing
  updateControls()
}
$('#speed').onclick = (e) => {
  speed = speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1
  e.currentTarget.textContent = `${speed}×`
}
$('#plus').onclick = () => scale(1.16)
$('#minus').onclick = () => scale(1 / 1.16)
$('#reset').onclick = () => {
  zoom = 1
  setView(-45)
}
$('#info').onclick = () => $('#help').showModal()
for (const button of viewButtons) {
  button.onclick = () => setView(Number(button.dataset.angle))
}
slider.oninput = () => {
  playing = false
  phase = slider.value / 1000
  updateControls()
}
canvas.onwheel = (e) => {
  e.preventDefault()
  scale(Math.exp(-e.deltaY * 0.001))
}
const points = new Map()
function distance() {
  const [a, b] = points.values()
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
}
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  points.set(e.pointerId, e)
  spin = false
  updateControls()
}
canvas.onlostpointercapture =
  canvas.onpointercancel =
  canvas.onpointerup =
    (e) => points.delete(e.pointerId)
canvas.onpointermove = (e) => {
  const prev = points.get(e.pointerId)
  if (!prev) return
  const previousDistance = points.size === 2 ? distance() : 0
  points.set(e.pointerId, e)
  if (previousDistance > 1) scale(distance() / previousDistance)
  else if (points.size === 1)
    setView(
      angle - ((e.clientX - prev.clientX) * 330) / canvas.clientWidth,
      pitch + (e.clientY - prev.clientY) * 0.18,
    )
}
canvas.onkeydown = (e) => {
  const delta = {
    ArrowLeft: [-10, 0],
    ArrowRight: [10, 0],
    ArrowUp: [0, 5],
    ArrowDown: [0, -5],
  }[e.key]
  if (delta) {
    setView(angle + delta[0], pitch + delta[1])
    e.preventDefault()
  }
  if (e.code === 'Space') {
    $('#play').click()
    e.preventDefault()
  }
}
new ResizeObserver(() => {
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
  dirty = true
}).observe(canvas)

function frame(time) {
  const dt = Math.min(0.12, (time - last) / 1000)
  last = time
  const duration = current.track?.duration ?? 4
  if (playing) phase = (phase + (dt * speed) / duration) % 1
  if (spin) angle += dt * 26
  if (dirty || playing || spin) {
    models[mode].animate(phase, current)
    slider.value = phase * 1000
    slider.style.setProperty('--progress', `${phase * 100}%`)
    const elapsed = (phase * duration).toFixed(1)
    const total = Number(duration.toFixed(1))
    $('output').textContent = `${elapsed} / ${total} s`
    slider.setAttribute('aria-valuetext', `${elapsed} of ${total} seconds`)
    for (const button of viewButtons) {
      const delta =
        euclideanModulo(angle - Number(button.dataset.angle) + 180, 360) - 180
      button.setAttribute('aria-pressed', Math.abs(delta) < 1)
    }
    positionCamera(camera, current, {
      angle,
      pitch,
      zoom,
      ratio: canvas.clientWidth / canvas.clientHeight,
    })
    renderer.render(scene, camera)
    dirty = false
  }
  requestAnimationFrame(frame)
}
updateControls()
requestAnimationFrame(frame)

const dialog = $('#importer')
let job = null
function addTrack(track) {
  validateTrack(track)
  const label = `Imported squat ${library.length - exercises.length + 1}`
  library.push({
    id: 'squat',
    name: label,
    equipment: track.barbell ? 'barbell' : 'bodyweight',
    gear: track.barbell ? 'Simulated barbell' : 'Bodyweight',
    track,
  })
  picker.add(new Option(label, 'capture-' + library.length))
  choose(library.length - 1)
  phase = 0
  playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
  updateControls()
}
$('#model-link').href = modelURL
const weights = $('#weights')
$('#modelButton').onclick = () => weights.click()
weights.onchange = () => {
  $('#modelName').textContent = weights.files[0]?.name ?? ''
}
$('#open').onclick = () => {
  playing = false
  updateControls()
  $('#progress').textContent = ''
  dialog.showModal()
}
$('#cancel').onclick = () => dialog.close()
dialog.onclose = () => job?.abort()
$('#videoButton').onclick = () => $('#file').click()
$('#jsonButton').onclick = () => $('#json').click()
async function load(input) {
  const file = input.files[0]
  if (!file || job) return
  input.value = ''
  const progress = (message) => {
    $('#progress').textContent = message
  }
  job = new AbortController()
  $('#jsonButton').disabled = $('#videoButton').disabled = true
  $('#cancel').textContent = 'Cancel'
  try {
    let track
    if (input.id === 'json') {
      if (file.size > 250000)
        throw Error('Choose a JSON file no larger than 250 KB.')
      track = JSON.parse(await file.text())
    } else {
      const local = weights.files[0]
      if (local && local.size !== 9398198)
        throw Error('Select the .task file linked under Offline options.')
      track = await convert(
        file,
        local,
        $('#loaded').checked,
        progress,
        job.signal,
      )
    }
    if (!job.signal.aborted) {
      addTrack(track)
      dialog.close()
    }
  } catch (err) {
    if (!job.signal.aborted)
      progress(
        err instanceof SyntaxError
          ? 'Unable to parse this JSON file.'
          : err.message,
      )
  } finally {
    job = null
    $('#jsonButton').disabled = $('#videoButton').disabled = false
    $('#cancel').textContent = 'Close'
  }
}
for (const input of [$('#file'), $('#json')]) input.onchange = () => load(input)
$('#save').onclick = () => {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(current.track)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = 'squat-opengym3d.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
if ($('#demo')) {
  addTrack(JSON.parse($('#demo').textContent))
  setView(132, 13)
}
