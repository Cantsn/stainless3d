import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readDwg } from 'acadrust.js'
import { runDwg } from '../src/dwg-wasi.js'
import { defaults, part } from '../src/part.js'

test('Browser DWG converter preserves sheet geometry and layers without a backend', async () => {
  const code = await WebAssembly.compile(
    await readFile(new URL('../public/dwg/dxf2dwg.wasm', import.meta.url)),
  )
  const dir = await mkdtemp(join(tmpdir(), 'forma-static-'))
  try {
    for (const [p, withBends] of [
      [defaults, true],
      [{ ...defaults, hole: 5, angle: 60, copies: 5, columns: 3 }, false],
      [{ ...defaults, hole: 6, copies: 100, columns: 10 }, true],
    ]) {
      const file = join(dir, 'part.dwg')
      await writeFile(file, await runDwg(code, p, withBends))
      const doc = await readDwg(file)
      const g = part(p)
      const entities = doc.entities()
      assert.equal(doc.version, 'AC1018')
      const outlines = entities.filter((e) => e.type === 'LWPOLYLINE' && e.closed && e.layer === 'CUT')
      assert.equal(outlines.length, p.copies)
      assert.equal(
        entities.filter((e) => e.type === 'CIRCLE' && e.layer === 'CUT').length,
        g.holes.length * p.copies,
      )
      assert.equal(
        entities.filter((e) => e.type === 'LINE' && e.layer === 'BEND_UP').length,
        withBends ? g.bends.length * p.copies : 0,
      )
      for (const [index, outline] of outlines.entries()) {
        const [x, y] = g.positions[index]
        assert.equal(outline.vertices.length, g.contour.length)
        outline.vertices.forEach((pt, j) => {
          assert.ok(Math.abs(pt.x - x - g.contour[j][0]) < 1e-5)
          assert.ok(Math.abs(pt.y - y - g.contour[j][1]) < 1e-5)
        })
      }
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
