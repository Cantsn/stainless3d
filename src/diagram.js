import { part, fmt } from './part.js'

// Drawing primitives in page coordinates, reused for SVG and PDF.
export function diagram(p, view, W, H, dims = true, multi = false) {
  const g = part(p),
    out = []
  const path = (pts, style = 'part', close = false) => out.push({ pts, style, close })
  const line = (a, b, style = 'part') => path([a, b], style)
  const circle = (x, y, r) => out.push({ x, y, r, style: 'part' })
  const text = (x, y, label, rot = 0, style = 'note') => out.push({ x, y, label, rot, style })
  const dim = (x, y, len, v, label, dist) => {
    if (!dims) return
    const xy = (a, b) => (v ? [x + b, y + a] : [x + a, y + b])
    for (const [t, sign] of [
      [0, 1],
      [len, -1],
    ]) {
      line(xy(t, Math.sign(dist) * 4), xy(t, dist + Math.sign(dist) * 6), 'dim')
      path([xy(t, dist), xy(t + sign * 7, dist - 2), xy(t + sign * 7, dist + 2)], 'arrow', true)
    }
    line(xy(0, dist), xy(len, dist), 'dim')
    text(...xy(len / 2, dist + Math.sign(dist) * 13), label, v ? -90 : 0)
  }
  if (view === 'flat') {
    const fw = multi ? g.nw : g.fw,
      fd = multi ? g.nd : g.fd
    const sc = Math.min((W - 148) / fw, (H - 130) / fd)
    const X = (W - fw * sc) / 2 - 8,
      Y = (H - fd * sc) / 2 + 10
    const positions = multi ? g.positions : [[0, 0]]
    for (const [a, b] of positions) {
      const xy = ([x, y]) => [X + (x + a) * sc, Y + (fd - y - b) * sc]
      path(g.contour.map(xy), 'surface', true)
      for (const h of g.holes) circle(...xy(h), (p.hole * sc) / 2)
      for (const bend of g.bends) line(xy(bend.from), xy(bend.to), 'bend')
    }
    dim(X, Y, fw * sc, false, fmt(fw) + ' mm', -30)
    dim(X + fw * sc, Y, fd * sc, true, fmt(fd) + ' mm', 30)
  } else {
    const S = Math.min((W - 230) / (g.w + g.d), (H - 196) / (g.d + g.h))
    const X = (W - (g.w + g.d) * S - 112) / 2,
      Y = (H - (g.d + g.h) * S - 82) / 2
    const w = g.w * S,
      d = g.d * S,
      h = g.h * S,
      fy = Y + d + 82
    if (d > 108) {
      out.push({ style: 'preview', x: X + w + 112, y: Y, size: d })
      text(X + w + 112 + d / 2, Y + d + 26, '3B GÖRÜNÜŞ', 0, 'caption')
    }
    const [f, r, b, l] = p.edges.map((on) => (on ? g.off * S : 0))
    const top = (x, y) => [X + x, Y + y]
    const c = g.c * S
    const box = (x, y, w, h) =>
      path(
        [
          [x, y],
          [x + w, y],
          [x + w, y + h],
          [x, y + h],
        ],
        'part',
        true,
      )
    box(X + l, Y + b, g.x * S, g.y * S)
    if (f) path([top(l, d - f), top(l + c, d), top(w - r - c, d), top(w - r, d - f)])
    if (b) path([top(l, b), top(l + c, 0), top(w - r - c, 0), top(w - r, b)])
    if (r) path([top(w - r, b), top(w, b + c), top(w, d - f - c), top(w - r, d - f)])
    if (l) path([top(l, b), top(0, b + c), top(0, d - f - c), top(l, d - f)])
    for (const [a, u] of g.holes) circle(...top(l + (a - g.ox) * S, d - f - (u - g.oy) * S), (p.hole * S) / 2)
    dim(X, Y, w, false, fmt(g.w), -28)
    dim(X, Y, d, true, fmt(g.d), -28)
    function elevation(x, y, len, lf, rt, face) {
      const z = Math.sin(g.a) * c
      const side = (a, sign, m) => {
        const q = a + sign * m
        const t = p.t * S
        if (!m) {
          line([a, y + h - t], [a, y + h])
          return
        }
        const points = []
        for (const [i, rad] of [g.R, p.radius].entries()) {
          const curve = Array.from({ length: 16 }, (_, j) => {
            const ang = (g.a * j) / 15
            return [q - sign * rad * S * Math.sin(ang), y + h - g.R * S + rad * S * Math.cos(ang)]
          })
          curve.push([a + sign * i * t * Math.sin(g.a), y + (1 - i) * t * Math.cos(g.a)])
          points.push(...(i ? curve.reverse() : curve))
        }
        path(points)
      }
      side(x, 1, lf)
      side(x + len, -1, rt)
      const L = x + lf,
        R = x + len - rt
      line([L, y + h], [R, y + h])
      line([L, y + h - p.t * S], [R, y + h - p.t * S])
      if (face)
        path([
          [L, y + h],
          [L, y + z],
          [L + c, y],
          [R - c, y],
          [R, y + z],
          [R, y + h],
        ])
    }
    elevation(X, fy, w, l, r, f || b)
    elevation(X + w + 112, fy, d, f, b, r || l)
    dim(X, fy, h, true, fmt(g.h), -28)
    text(X + w / 2, Y + d + 26, 'ÜST GÖRÜNÜŞ', 0, 'caption')
    text(X + w / 2, fy + h + 26, 'ÖN GÖRÜNÜŞ', 0, 'caption')
    text(X + w + 112 + d / 2, fy + h + 26, 'SAĞ GÖRÜNÜŞ', 0, 'caption')
  }
  return out
}
