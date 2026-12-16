import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const root = new URL('../', import.meta.url)

test('The npm package excludes the viewer and its video runtime', () => {
  const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'))
  const [archive] = JSON.parse(
    execSync('npm pack --dry-run --json --ignore-scripts', {
      cwd: root,
      encoding: 'utf8',
    }),
  )
  const paths = archive.files.map(({ path }) => path)
  assert.ok(paths.includes('src/index.js'))
  for (const path of paths) {
    assert.doesNotMatch(path, /^(demo|docs|scripts|examples)\/|\.html$/)
  }
  assert.ok(!manifest.dependencies['@mediapipe/tasks-vision'])
})
