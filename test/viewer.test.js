import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'

const html = readFileSync(new URL('../demo/index.html', import.meta.url), 'utf8')

test('The standalone viewer includes the full license notices', () => {
  const notices = html.match(/<!--\n([\s\S]*?)-->/)
  assert.ok(notices, 'Missing license block')
  for (const file of [
    'LICENSE',
    'licenses/THIRD-PARTY.txt',
    'licenses/Apache-2.0.txt',
    'node_modules/@fontsource-variable/geist/LICENSE',
  ]) {
    const notice = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
    assert.ok(notices[1].includes(notice), `Missing ${file}`)
  }
})

test('The offline runtime matches the installed MediaPipe files', () => {
  for (const [id, extension] of [
    ['mp-loader', 'js'],
    ['mp-wasm', 'wasm'],
  ]) {
    const script = html.match(new RegExp(`id="${id}">([^<]+)</script>`))
    assert.ok(script, `Missing ${id}`)
    const bytes = gunzipSync(Buffer.from(script[1], 'base64'))
    const path = `../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.${extension}`
    assert.ok(bytes.equals(readFileSync(new URL(path, import.meta.url))), id)
  }
})
