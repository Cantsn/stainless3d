import { existsSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { readDxf, readDwg } from 'acadrust.js'
import { part } from './src/part.js'
import { dxf } from './src/cad.js'

const convert = promisify(execFile)
const exe = join(process.cwd(), '.cache', 'bin', 'dxf2dwg')

// LibreDWG reserves low handles (especially 1F for model space) during DXF
// import. Rebase handles only in the intermediate document. Write a standard
// dictionary definition so the R2004 class section isn't empty.
export function forLibreDwg(data) {
  const lines = data.split('\n')
  const handleCodes = ['5', '105', '330', '340', '350', '360', '390']
  const ids = new Map()
  for (let i = 0; i < lines.length; i += 2) {
    if (lines[i] === '0' && lines[i + 1] === 'BLOCK_RECORD' && lines[i + 2] === '5') {
      for (let j = i + 4; j < lines.length && lines[j] !== '0'; j += 2) {
        if (lines[j] === '2' && ['*Model_Space', '*Paper_Space'].includes(lines[j + 1]))
          ids.set(lines[i + 3], lines[j + 1] === '*Model_Space' ? '1F' : '1B')
      }
    }
  }
  if (ids.size !== 2) throw Error('Missing DXF block records')
  for (let i = 0; i < lines.length; i += 2) {
    const h = lines[i + 1]
    if (handleCodes.includes(lines[i]) && h !== '0')
      lines[i + 1] = ids.get(h) ?? (parseInt(h, 16) + 256).toString(16).toUpperCase()
  }
  return lines
    .join('\n')
    .replace(
      'CLASSES\n',
      'CLASSES\n0\nCLASS\n1\nACDBDICTIONARYWDFLT\n2\nAcDbDictionaryWithDefault\n3\nObjectDBX Classes\n90\n0\n91\n0\n280\n0\n281\n0\n',
    )
}

// Never accept uploaded CAD files. The native reader sees only DXF generated
// locally from numeric sheet parameters. Files are scoped to this request.
export async function makeDwg(p, withBends = true) {
  const g = part(p)
  const job = await mkdtemp(join(tmpdir(), 'forma-'))
  const source = join(job, 'source.dxf'),
    target = join(job, 'output.dwg')
  try {
    const sourceText = dxf(p, withBends)
    if (existsSync(exe)) {
      await writeFile(source, forLibreDwg(sourceText))
      await convert(exe, ['--as', 'r2004', '-o', target, source], { timeout: 15000, cwd: job })
    } else {
      await writeFile(source, sourceText)
      const doc = await readDxf(source)
      await doc.writeDwg(target)
    }
    const reopened = await readDwg(target)
    const entities = reopened.entities()
    const outlines = entities.filter((e) => e.layer === 'CUT' && e.type === 'LWPOLYLINE' && e.closed)
    const circles = entities.filter((e) => e.layer === 'CUT' && e.type === 'CIRCLE')
    const bends = entities.filter((e) => e.layer === 'BEND_UP' && e.type === 'LINE')
    if (
      outlines.length !== p.copies ||
      circles.length !== p.copies * g.holes.length ||
      bends.length !== (withBends ? p.copies * g.count : 0)
    )
      throw Error('DWG entity check failed')
    for (const [i, shape] of outlines.entries()) {
      const [x, y] = g.positions[i]
      if (
        shape.vertices.length !== g.contour.length ||
        shape.vertices.some(
          (v, j) => Math.abs(v.x - x - g.contour[j][0]) > 1e-5 || Math.abs(v.y - y - g.contour[j][1]) > 1e-5,
        )
      )
        throw Error('DWG outline check failed')
    }
    return await readFile(target)
  } finally {
    await rm(job, { recursive: true, force: true })
  }
}

export function installApi(server) {
  server.middlewares.use('/api/dwg', async (req, res) => {
    if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) {
      res.writeHead(405)
      res.end()
      return
    }
    try {
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > 4096) throw Error('Bad request')
      }
      const { p, withBends } = JSON.parse(body)
      const file = await makeDwg(p, withBends !== false)
      res.writeHead(200, { 'content-type': 'application/acad', 'cache-control': 'no-store' })
      res.end(file)
    } catch {
      res.writeHead(422)
      res.end('DWG dosyası oluşturulamadı.')
    }
  })
}
