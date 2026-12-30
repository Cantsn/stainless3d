import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from 'three'
import { part } from './part.js'

// One watertight boundary, shared by the viewport and STL. Z points up.
// kind = 0 base, 1 outside, 2 inside, 3 cut edge, 4 round, 5 hole.
export function sheetGeometry(p) {
  const { x, y, R, a, c, leg, holes, ox, oy } = part(p)
  const pos = [],
    kind = []
  const tri = (a, b, c, k) => {
    pos.push(...a, ...b, ...c)
    kind.push(k, k, k)
  }
  const quad = (a, b, c, d, k) => {
    tri(a, b, c, k)
    tri(a, c, d, k)
  }
  const base = [
    [-x / 2, -y / 2],
    [x / 2, -y / 2],
    [x / 2, y / 2],
    [-x / 2, y / 2],
  ]
  const loops = holes.map(([cx, cy]) =>
    Array.from({ length: 64 }, (_, i) => {
      const ang = (-2 * Math.PI * i) / 64
      return [cx - ox - x / 2 + (p.hole / 2) * Math.cos(ang), cy - oy - y / 2 + (p.hole / 2) * Math.sin(ang)]
    }),
  )
  const verts = [base, ...loops].flat()
  const vec = (poly) => poly.map(([u, v]) => new Vector2(u, v))
  for (const [i, j, k] of ShapeUtils.triangulateShape(vec(base), loops.map(vec))) {
    const v = (i, z) => [...verts[i], z]
    tri(v(i, p.t), v(j, p.t), v(k, p.t), 0)
    tri(v(k, 0), v(j, 0), v(i, 0), 0)
  }
  for (const loop of loops)
    loop.forEach((s, i) => {
      const e = loop[(i + 1) % loop.length]
      quad([...s, 0], [...e, 0], [...e, p.t], [...s, p.t], 5)
    })
  base.forEach(([bx, by], index) => {
    const [u, v] = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ][index]
    const len = index % 2 ? y : x
    const at = (s, f, z) => [bx + s * u + f * v, by + s * v - f * u, z]
    if (!p.edges[index]) {
      quad(at(0, 0, 0), at(len, 0, 0), at(len, 0, p.t), at(0, 0, p.t), 3)
      return
    }
    const ring = (angle, distance = 0, ch = 0) => {
      const pt = (s, r) =>
        at(
          s,
          r * Math.sin(angle) + distance * Math.cos(angle),
          R - r * Math.cos(angle) + distance * Math.sin(angle),
        )
      return [pt(ch, R), pt(len - ch, R), pt(len - ch, p.radius), pt(ch, p.radius)]
    }
    let prev = ring(0)
    const extend = (next, bend) => {
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        quad(prev[i], prev[j], next[j], next[i], i % 2 ? 3 : bend ? 4 : i === 0 ? 1 : 2)
      }
      prev = next
    }
    for (let i = 1; i <= 36; i++) extend(ring((a * i) / 36), true)
    if (leg > c) extend(ring(a, leg - c), false)
    if (c > 0) extend(ring(a, leg, c), false)
    quad(...prev, 3)
  })
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('kind', new Float32BufferAttribute(kind, 1))
  geo.computeVertexNormals()
  return geo
}
