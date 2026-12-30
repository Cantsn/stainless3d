import { test } from 'node:test'
import assert from 'node:assert/strict'
import { part, defaults, parseText, safeProject } from '../src/part.js'
import { sheetGeometry } from '../src/model.js'
import { readDxf, readDwg } from 'acadrust.js'
import { dxf } from '../src/cad.js'
import { makeDwg } from '../server.js'
import { writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const close = (a, b) => assert(Math.abs(a - b) < 1e-4, a + ' != ' + b)
test('Flat sized from tangent lengths and neutral-axis arcs', () => {
  const g = part(defaults)
  close(g.ba, Math.PI * 0.5 * (2 + 1.5 * 0.42))
  close(g.fw, 313 + 2 * (21.5 + g.ba))
  close(g.fd, 213 + 2 * (21.5 + g.ba))
  close(g.weight, 1.1107196)
  close(g.bends[0].from[1], 21.5 + g.ba / 2)
})
test('Area equals shoelace area minus holes and repeats leave specified gaps', () => {
  for (let mask = 0; mask < 16; mask++) {
    const p = {
      ...defaults,
      copies: 7,
      columns: 3,
      angle: 60,
      hole: 5,
      edges: defaults.edges.map((_, i) => !!(mask & (1 << i))),
    }
    const g = part(p)
    let area = 0
    g.contour.forEach(([x, y], i) => {
      const [u, v] = g.contour[(i + 1) % g.contour.length]
      area += (x * v - u * y) / 2
    })
    close(area - Math.PI * 25, g.area)
    close(g.nw, 3 * g.fw + 10)
    close(g.nd, 3 * g.fd + 10)
    close(g.positions[6][1], 2 * g.fd + 10)
  }
})
test('Watertight outward folded mesh matches all three exterior dimensions', () => {
  for (const angle of [30, 60, 90])
    for (const mask of [0, 1, 5, 7, 15]) {
      const p = { ...defaults, hole: 6, angle, edges: defaults.edges.map((_, i) => !!(mask & (1 << i))) }
      let geo = sheetGeometry(p)
      geo.computeBoundingBox()
      const { min, max } = geo.boundingBox
      close(max.x - min.x, p.width)
      close(max.y - min.y, p.depth)
      close(max.z - min.z, mask ? p.height : p.t)
      const pos = geo.attributes.position.array,
        edges = new Map()
      for (let i = 0; i < pos.length; i += 9) {
        const v = [0, 3, 6].map((o) => pos.slice(i + o, i + o + 3).join(','))
        for (let j = 0; j < 3; j++) {
          const a = v[j],
            b = v[(j + 1) % 3],
            key = [a, b].sort().join(' ')
          assert.notEqual(a, b)
          const uses = edges.get(key) || []
          uses.push(a > b ? 1 : -1)
          edges.set(key, uses)
        }
      }
      for (const uses of edges.values()) {
        assert.equal(uses.length, 2)
        assert.equal(uses[0] + uses[1], 0)
      }
      geo.dispose()
    }
})
test('Invalid inputs cannot generate degenerate templates', () => {
  for (const q of [
    { height: 2 },
    { width: 10, angle: 45 },
    { inset: 12, hole: 25 },
    { columns: 2 },
    { t: null },
    { material: 'constructor' },
    { copies: 1.5 },
  ]) {
    assert.throws(() => part({ ...defaults, ...q }))
  }
  assert.throws(() => safeProject({ name: '', p: defaults }))
})
test('Turkish input accepts localized decimals, units and edge types', () => {
  assert.deepEqual(parseText('400 × 260 × 30 mm, 2 mm alüminyum tepsi, iç yarıçap 3 mm'), {
    width: 400,
    depth: 260,
    height: 30,
    t: 2,
    material: 'alu',
    edges: [true, true, true, true],
    radius: 3,
  })
  assert.deepEqual(parseText('1,2 mm kalınlığında 40x25 cm düz sac'), {
    width: 400,
    depth: 250,
    t: 1.2,
    edges: [false, false, false, false],
  })
  assert.deepEqual(parseText('300x200 mm 4 kenar büküm'), {
    width: 300,
    depth: 200,
    edges: [true, true, true, true],
  })
  assert.deepEqual(parseText('U profil, kalınlık 3 mm, açı 75°'), {
    t: 3,
    angle: 75,
    edges: [true, false, true, false],
  })
  assert.deepEqual(parseText('desteklenmeyen tarif'), {})
})
test('Round-trip contour layers on both output types, including cut-only layouts', async () => {
  const p = { ...defaults, hole: 6, copies: 5, columns: 2 }
  const temp = await mkdtemp(join(tmpdir(), 'forma-test-'))
  try {
    for (const bends of [true, false]) {
      for (const fmt of ['dxf', 'dwg']) {
        const file = join(temp, 'test.' + fmt)
        await writeFile(file, fmt === 'dxf' ? dxf(p, bends) : await makeDwg(p, bends))
        const doc = await (fmt === 'dxf' ? readDxf : readDwg)(file)
        const all = doc.entities()
        const outlines = all.filter((e) => e.layer === 'CUT' && e.type === 'LWPOLYLINE' && e.closed)
        assert.equal(outlines.length, 5)
        close(outlines[0].vertices[0].x, part(p).ox)
        assert.equal(all.filter((e) => e.layer === 'CUT' && e.type === 'CIRCLE').length, 20)
        assert.equal(all.filter((e) => e.layer === 'BEND_UP').length, bends ? 20 : 0)
      }
    }
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
})
