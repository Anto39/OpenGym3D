import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'

const read = (file) => readFileSync(file, 'utf8')

function embedRuntime(id, extension) {
  const path = `node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.${extension}`
  const bytes = gzipSync(readFileSync(path), { level: 9 })
  // Use the gzip "unknown OS" marker so builds match across platforms.
  bytes[9] = 255
  return `<script type="application/octet-stream" id="${id}">${bytes.toString('base64')}</script>`
}

const bundle = await build({
  entryPoints: ['demo/main.js'],
  bundle: true,
  minify: true,
  write: false,
  legalComments: 'inline',
})

const fontDir = 'node_modules/@fontsource-variable/geist'
const font = readFileSync(`${fontDir}/files/geist-latin-wght-normal.woff2`)
const css = read('demo/style.css').replace(
  'geist.woff2',
  `data:font/woff2;base64,${font.toString('base64')}`,
)
const notices = [
  'LICENSE',
  'licenses/THIRD-PARTY.txt',
  'licenses/Apache-2.0.txt',
  `${fontDir}/LICENSE`,
].map(read)
const html = read('demo/template.html')
  .replace(
    '<!--ENGINE-->',
    () => embedRuntime('mp-loader', 'js') + embedRuntime('mp-wasm', 'wasm'),
  )
  .replace('/*CSS*/', () => css)
  .replace('/*JS*/', () => bundle.outputFiles[0].text)
  .replace('<!--LICENSES-->', () => `<!--\n${notices.join('\n')}\n-->`)

writeFileSync('demo/index.html', html)
