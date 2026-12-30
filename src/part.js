export const materials = {
  inox: { name: 'Paslanmaz Çelik 304', density: 7.93, rgb: [1, 1, 1] },
  steel: { name: 'DKP Çelik DC01', density: 7.85, rgb: [0.79, 0.82, 0.86] },
  alu: { name: 'Alüminyum 5754', density: 2.66, rgb: [1.1, 1.1, 1.09] },
  copper: { name: 'Bakır Cu-ETP', density: 8.93, rgb: [1.08, 0.69, 0.49] },
  brass: { name: 'Pirinç CuZn37', density: 8.44, rgb: [1.1, 0.92, 0.55] },
}
export const defaults = {
  width: 320,
  depth: 220,
  height: 25,
  t: 1.5,
  radius: 2,
  angle: 90,
  k: 0.42,
  material: 'inox',
  edges: [true, true, true, true],
  chamfer: 8,
  hole: 0,
  inset: 15,
  copies: 1,
  columns: 1,
  gap: 5,
}
export const edgeNames = ['Ön', 'Sağ', 'Arka', 'Sol']
export const limits = {
  width: [10, 4000],
  depth: [10, 4000],
  height: [1, 1000],
  t: [0.2, 12],
  radius: [0.1, 100],
  angle: [30, 90],
  k: [0.1, 0.5],
  chamfer: [0, 200],
  hole: [0, 200],
  inset: [1, 2000],
  copies: [1, 100],
  columns: [1, 100],
  gap: [0, 500],
}
export const fmt = (n, d = 2) =>
  Number(n).toLocaleString('tr-TR', { maximumFractionDigits: d, useGrouping: false })
export const round = (n) => Math.round(n * 1000) / 1000

// Width, depth and height are measured on the outside of the folded part.
// Order follows the boundary counterclockwise, starting at the front (-Y).
export function part(p) {
  const { width: w, depth: d, height: h, radius: r, k, t, angle, edges, chamfer, hole, inset } = p
  if (
    typeof p.material !== 'string' ||
    !Object.hasOwn(materials, p.material) ||
    !Array.isArray(edges) ||
    edges.length !== 4 ||
    edges.some((v) => typeof v !== 'boolean')
  )
    throw Error('Geçersiz malzeme veya büküm yönü.')
  for (const [key, [lo, hi]] of Object.entries(limits))
    if (!Number.isFinite(p[key]) || p[key] < lo || p[key] > hi)
      throw Error('Değer, izin verilen ' + fmt(lo) + ' – ' + fmt(hi) + ' aralığında olmalı.')
  if (!Number.isInteger(p.copies) || !Number.isInteger(p.columns) || p.columns > p.copies)
    throw Error('Adet ve sütun tam sayı olmalı. Sütun sayısı adedi aşamaz.')
  const count = edges.filter(Boolean).length
  const a = (angle * Math.PI) / 180,
    R = r + t,
    ba = a * (r + k * t)
  // The inner tip sits t*cos(a) above the outer tip on an inclined flange.
  const leg = (h - R * (1 - Math.cos(a)) - t * Math.cos(a)) / Math.sin(a)
  const off = R * Math.sin(a) + leg * Math.cos(a)
  const wing = leg + ba
  const [front, right, back, left] = edges.map(Number)
  const x = w - off * (left + right),
    y = d - off * (front + back)
  if (count && (leg < 0.1 || h <= t)) throw Error('Kenar yüksekliğini artırın veya iç yarıçapı küçültün.')
  if (x < 1 || y < 1) throw Error('Taban için yeterli alan yok. Ölçüleri veya büküm açısını artırın.')
  const c = count
    ? Math.min(chamfer, leg, ...edges.map((on, i) => (on ? (i % 2 ? y : x) / 2 - 0.01 : Infinity)))
    : 0
  const fw = x + wing * (left + right),
    fd = y + wing * (front + back)
  const ox = left * wing,
    oy = front * wing
  const b0 = [ox, oy],
    b1 = [ox + x, oy],
    b2 = [ox + x, oy + y],
    b3 = [ox, oy + y]
  const corners = [b0, b1, b2, b3],
    contour = [],
    bends = [],
    holes = []
  let area = x * y,
    perimeter = 0
  corners.forEach(([cx, cy], i) => {
    const [u, v] = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ][i]
    const L = i % 2 ? y : x
    const at = (s, f) => [cx + s * u + f * v, cy + s * v - f * u]
    contour.push(at(0, 0))
    if (edges[i]) {
      if (c > 0) contour.push(at(0, wing - c))
      contour.push(at(c, wing), at(L - c, wing))
      if (c > 0) contour.push(at(L, wing - c))
      bends.push({ i, from: at(0, ba / 2), to: at(L, ba / 2), length: L })
      area += L * wing - c * c
    }
  })
  if (hole > 0) {
    if (hole < 0.5 || inset <= hole / 2 || 2 * inset + hole >= Math.min(x, y))
      throw Error('Delikler çakışıyor veya tabana sığmıyor. Çapı ve merkez mesafesini kontrol edin.')
    for (const a of [inset, x - inset]) for (const b of [inset, y - inset]) holes.push([ox + a, oy + b])
    area -= Math.PI * hole ** 2
    perimeter += 4 * Math.PI * hole
  }
  contour.forEach(([x, y], i) => {
    let b = contour[(i + 1) % contour.length]
    perimeter += Math.hypot(x - b[0], y - b[1])
  })
  const nw = p.columns * (fw + p.gap) - p.gap,
    rows = Math.ceil(p.copies / p.columns),
    nd = rows * (fd + p.gap) - p.gap
  const positions = Array.from({ length: p.copies }, (_, i) => [
    (fw + p.gap) * (i % p.columns),
    (fd + p.gap) * Math.floor(i / p.columns),
  ])
  const weight = (area * t * materials[p.material].density) / 1e6
  return {
    count,
    ba,
    leg,
    off,
    wing,
    a,
    R,
    c,
    x,
    y,
    w,
    d,
    h: count ? h : t,
    fw,
    fd,
    ox,
    oy,
    area,
    perimeter,
    weight,
    contour,
    holes,
    bends,
    positions,
    nw,
    nd,
    rows,
  }
}

export function safeProject(data) {
  const p = Object.fromEntries(Object.keys(defaults).map((k) => [k, data.p?.[k]]))
  part(p)
  if (typeof data.name !== 'string' || !data.name.trim()) throw Error('Proje adı eksik.')
  return { name: data.name.trim().slice(0, 50), p }
}
export function parseText(input) {
  const s = input
    .toLowerCase()
    .replaceAll('ı', 'i')
    .replaceAll('ç', 'c')
    .replaceAll('ğ', 'g')
    .replaceAll('ş', 's')
    .replaceAll('ü', 'u')
    .replaceAll('ö', 'o')
    .replaceAll('i̇', 'i')
    .replaceAll(',', '.')
  const out = {},
    num = '(\\d+(?:\\.\\d+)?)',
    unit = '\\s*(mm|cm|milimetre|santimetre)?'
  const mm = (n, u) => round(Number(n) * (['cm', 'santimetre'].includes(u) ? 10 : 1))
  const triple = new RegExp(
    num + unit + '\\s*[x×*]\\s*' + num + unit + '(?:\\s*[x×*]\\s*' + num + unit + ')?',
  ).exec(s)
  if (triple) {
    const u = triple[6] || triple[4] || triple[2]
    out.width = mm(triple[1], triple[2] || u)
    out.depth = mm(triple[3], triple[4] || u)
    if (triple[5]) out.height = mm(triple[5], triple[6] || u)
  }
  const rest = s.replace(triple?.[0] || '', ' ').replace(/\b[1-4]\s+kenar(?:i|li)?\b/g, ' ')
  const measures = {
    width: 'genislik|genisligi|en|eni|uzunluk|uzunlugu',
    depth: 'derinlik|derinligi|boy|boyu',
    height: 'yukseklik|yuksekligi|kenar|flans|dudak',
    t: 'kalinlik|kalinligi|sac kalinligi|t',
    radius: 'radyus|yaricap|ic yaricap|r',
    chamfer: 'pah',
    hole: 'delik capi|cap|ø',
    k: 'k faktoru|k',
    angle: 'aci|acisi',
  }
  for (const [key, label] of Object.entries(measures)) {
    const first = new RegExp('(?:^|[^a-z])(?:' + label + ')\\s*[:=]?\\s*' + num + unit).exec(rest)
    const last = new RegExp(
      num + unit + "(?:['’]?(?:lik|luk))?\\s*(?:" + label + ')(?![a-z]|\\s*[:=]?\\s*\\d)',
    ).exec(rest)
    const heightBeforeEdge =
      key === 'height' && /(\d+(?:\.\d+)?)\s*(mm|cm)\s*(?:kenar|flans|dudak)(?![a-z])/.exec(rest)
    const v = heightBeforeEdge || first || last
    if (v) out[key] = mm(v[1], v[2])
  }
  const thickness =
    /(\d+(?:\.\d+)?)\s*mm(?:['’]?lik)?\s+(?:paslanmaz|aluminyum|celik|dkp|sac|bakir|pirinc|kalin)/.exec(
      s.replace(triple?.[0] || '', ''),
    )
  if (thickness && !out.t) out.t = +thickness[1]
  const hole = /(\d+(?:\.\d+)?)\s*mm(?:['’]?lik)?\s*(?:capinda )?delik/.exec(rest)
  if (hole) out.hole = +hole[1]
  const deg = /(\d+(?:\.\d+)?)\s*(?:°|derece)/.exec(s)
  if (deg) out.angle = +deg[1]
  if (/paslanmaz|inox|aisi *304/.test(s)) out.material = 'inox'
  else if (/aluminyum/.test(s)) out.material = 'alu'
  else if (/celik|dkp/.test(s)) out.material = 'steel'
  else if (/bakir/.test(s)) out.material = 'copper'
  else if (/pirinc/.test(s)) out.material = 'brass'
  if (/duz (?:sac|plaka|levha)|bukumsuz/.test(s)) out.edges = [false, false, false, false]
  else if (/(?:tek|1|bir) (?:kenar|bukum)|l profil/.test(s)) out.edges = [true, false, false, false]
  else if (/(?:iki|2) (?:kenar|bukum)|u (?:kanal|profil)/.test(s)) out.edges = [true, false, true, false]
  else if (/(?:uc|3) (?:kenar|bukum)/.test(s)) out.edges = [false, true, true, true]
  else if (/tepsi|kutu|(?:dort|4) (?:kenar|bukum)/.test(s)) out.edges = [true, true, true, true]
  if (/pahsiz/.test(s)) out.chamfer = 0
  if (/deliksiz/.test(s)) out.hole = 0
  return out
}
