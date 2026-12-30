import { preview } from './thumbnail'
import { jsPDF } from 'jspdf'
import { part, fmt, edgeNames, materials } from './part.js'
import { diagram } from './diagram.js'

const ink = '#202b39',
  muted = '#637081',
  orange = '#e65114',
  line = '#dce2e8',
  pale = '#f4f7fa'
async function font(weight) {
  const res = await fetch(import.meta.env.BASE_URL + 'fonts/NotoSans-' + weight + '.ttf')
  if (!res.ok) throw Error('Rapor yazı tipi yüklenemedi.')
  const data = new Uint8Array(await res.arrayBuffer())
  let binary = ''
  for (let i = 0; i < data.length; i += 8192) binary += String.fromCharCode(...data.subarray(i, i + 8192))
  return btoa(binary)
}
export async function pdf({ name, p }, withBends) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', putOnlyUsedFonts: true, compress: true })
  doc.setProperties({ title: name + ' · Üretim raporu', author: 'Forma' })
  const fonts = await Promise.all(['Regular', 'Bold'].map(font))
  for (const [i, style] of ['normal', 'bold'].entries()) {
    const key = 'NotoSans-' + style + '.ttf'
    doc.addFileToVFS(key, fonts[i])
    doc.addFont(key, 'Noto', style)
  }
  const g = part(p)
  const text = (x, y, t, size = 10, bold = false, color = ink, opts = {}) => {
    doc
      .setFont('Noto', bold ? 'bold' : 'normal')
      .setFontSize(size)
      .setTextColor(color)
    doc.text(String(t), x, y, opts)
  }
  const rule = (y) => doc.setDrawColor(line).setLineWidth(0.7).line(38, y, 557, y)
  const box = (x, y, w, h, fill = pale) => doc.setFillColor(fill).roundedRect(x, y, w, h, 5, 5, 'F')
  const section = (y, s) => text(38, y, s, 13, true)
  const paragraph = (y, t, width = 514, x = 38, size = 10) => {
    doc.setFont('Noto', 'normal').setFontSize(size)
    const lines = doc.splitTextToSize(t, width)
    lines.forEach((s, i) => text(x, y + i * 15, s, size, false, muted))
  }
  const cell = (x, y, label, value) => {
    text(x, y, label, 9, false, muted)
    text(x, y + 17, value, 11, true)
  }
  const frame = (i, title) => {
    if (i !== 1) doc.addPage()
    text(38, 46, 'Forma', 20, true, orange)
    text(115, 45, 'SAC ÜRETİM RAPORU', 9, true, muted)
    text(557, 45, new Date().toLocaleDateString('tr-TR') + '    /    ' + i + ' – 3', 9, true, muted, {
      align: 'right',
    })
    rule(61)
    text(38, 99, title, 22, true)
    doc.setFontSize(12)
    const short = doc.getTextWidth(name) > 470 ? name.slice(0, 37) + '…' : name
    text(38, 121, short, 12, false, muted)
    rule(790)
    text(38, 809, 'ÖN TASARIM   /   Kesimden önce atölye onayı gereklidir.', 9, true, muted)
    text(557, 809, 'mm   ·   Ölçeksiz', 9, false, muted, { align: 'right' })
  }
  const draw = (view, x, y, w, h, dims = true, multi = false) => {
    const W = 880,
      H = (h / w) * W,
      S = w / W
    const items = diagram(p, view, W, H, dims, multi)
    for (const it of items) {
      const { style, pts, label, rot, close, r } = it
      const X = x + it.x * S,
        Y = y + it.y * S
      doc.setLineDashPattern(style === 'bend' ? [4, 2] : [], 0)
      doc.setLineWidth(style === 'dim' ? 0.55 : 0.9)
      doc.setDrawColor(style === 'bend' ? orange : ink)
      doc.setFillColor(style === 'arrow' ? ink : style === 'surface' ? '#f0f4f7' : '#ffffff')
      if (style === 'preview') {
        doc.addImage(preview(p), 'PNG', X, Y, it.size * S, it.size * S)
      } else if (label) {
        const size = style === 'caption' ? 8 : 9
        if (rot) {
          doc.setFont('Noto', 'normal').setFontSize(size)
          text(X + 2.7, Y + doc.getTextWidth(label) / 2, label, size, false, ink, { angle: 90 })
        } else
          text(X, Y + 3, label, size, style === 'caption', style === 'caption' ? muted : ink, {
            align: 'center',
          })
      } else if (r) doc.circle(X, Y, r * S, 'FD')
      else {
        const diffs = pts.slice(1).map(([u, v], j) => [(u - pts[j][0]) * S, (v - pts[j][1]) * S])
        doc.lines(
          diffs,
          x + pts[0][0] * S,
          y + pts[0][1] * S,
          [1, 1],
          ['surface', 'arrow'].includes(style) ? 'FD' : 'S',
          close,
        )
      }
    }
    doc.setLineDashPattern([], 0)
  }
  frame(1, 'Parça ve teknik çizim')
  box(38, 144, 519, 104)
  cell(52, 166, 'Malzeme', materials[p.material].name)
  cell(229, 166, 'Dış ölçüler (X × Y × Z)', [g.w, g.d, g.h].map((n) => fmt(n)).join(' × ') + ' mm')
  cell(414, 166, 'Sac kalınlığı', fmt(p.t) + ' mm')
  cell(52, 213, 'Net alan / parça', fmt(g.area, 1) + ' mm²')
  cell(229, 213, 'Kütle / parça', fmt(g.weight, 4) + ' kg')
  cell(414, 213, 'Kesim yolu / parça', fmt(g.perimeter) + ' mm')
  section(281, 'İzdüşümler')
  draw('drawing', 38, 294, 519, 290)
  rule(593)
  section(622, 'Geometri notları')
  paragraph(
    646,
    'Dış ölçüler bitmiş parçaya aittir. Düz taban ' +
      fmt(g.x) +
      ' × ' +
      fmt(g.y) +
      ' mm. ' +
      (g.count
        ? 'Köşeler açık, flanş uçlarında ' + fmt(g.c) + ' mm eşit kenarlı pah vardır.'
        : 'Parça bükümsüzdür.'),
  )
  paragraph(
    689,
    p.hole
      ? 'Tabanda 4 adet Ø' +
          fmt(p.hole) +
          ' mm delik. Merkezler düz tabanın her iki komşu kenarından ' +
          fmt(p.inset) +
          ' mm içeridedir.'
      : 'Taban deliksizdir. Delikler gerekiyorsa gelişmiş ayarlardan çap ve merkez payı girin.',
  )
  paragraph(
    732,
    'Hesaplanan kütle ' +
      fmt(materials[p.material].density) +
      ' g/cm³ yoğunluğa dayanır. Kaplama, çapak ve kesim kaybı hesaba katılmamıştır.',
  )
  frame(2, 'Düz açınım ve bükümler')
  draw('flat', 38, 133, 519, 297)
  text(38, 449, 'CUT   /   Kesim sınırı', 9, true)
  if (g.count) text(220, 449, 'BEND_UP   /   Büküm merkezi, kesmeyin', 9, true, orange)
  rule(463)
  if (g.count) {
    section(490, 'Büküm tablosu')
    const cols = [48, 144, 261, 401]
    box(38, 505, 519, 26)
    ;['Kenar', 'Boy (mm)', 'Merkez (mm)', 'Yön / dönüş açısı'].forEach((v, i) =>
      text(cols[i], 522, v, 9, true, muted),
    )
    g.bends.forEach(({ i, length, from }, j) => {
      const y = 550 + j * 25
      ;[
        edgeNames[i],
        fmt(length),
        i % 2 ? 'X = ' + fmt(from[0]) : 'Y = ' + fmt(from[1]),
        'Yukarı   /   ' + fmt(p.angle) + '°',
      ].forEach((v, k) => text(cols[k], y, v, 10, k === 0))
      rule(y + 8)
    })
    paragraph(
      657,
      'Sıfır noktası açınımın sol alt sınırıdır. Dönüş açısı düz sacdan ölçülür. İç açı ' +
        fmt(180 - p.angle) +
        '°, iç yarıçap ' +
        fmt(p.radius) +
        ' mm, K faktörü ' +
        fmt(p.k, 3) +
        '.',
    )
    paragraph(
      703,
      'Büküm payı = açı (radyan) × (iç yarıçap + K × kalınlık) = ' +
        fmt(g.ba, 3) +
        ' mm. Her kenarın açınıma katkısı ' +
        fmt(g.leg, 3) +
        ' mm düz boy + ' +
        fmt(g.ba, 3) +
        ' mm büküm payıdır.',
    )
    paragraph(
      751,
      'Dış kontur genişliği ' +
        fmt(g.fw, 3) +
        ' mm, derinliği ' +
        fmt(g.fd, 3) +
        ' mm. Kesim telafisi uygulanmamıştır.',
    )
  } else {
    section(492, 'Düz plaka')
    paragraph(
      523,
      'Bu parçada büküm yoktur. Kesim sınırı ' + fmt(g.fw) + ' × ' + fmt(g.fd) + ' mm boyutlarındadır.',
    )
  }
  frame(3, 'Çoğaltma ve üretim planı')
  box(38, 144, 519, 164)
  draw('flat', 45, 147, 230, 158, false, true)
  cell(290, 168, 'Dizilim', p.copies + ' adet  /  ' + g.rows + ' sıra × ' + p.columns + ' sütun')
  cell(290, 213, 'Yerleşim sınırı', fmt(g.nw) + ' × ' + fmt(g.nd) + ' mm')
  cell(290, 258, 'Toplam kütle', fmt(g.weight * p.copies, 4) + ' kg')
  cell(430, 258, 'Ara boşluk', fmt(p.gap) + ' mm')
  section(344, 'Önerilen iş akışı')
  const steps = [
    [
      'Ölçüleri doğrulayın.',
      'Referans ve dış ölçüleri kontrol edin. Malzeme sertifikasını, toleransları, yüzey yönünü ve koruyucu filmi atölyeyle netleştirin.',
    ],
    [
      'Kesim programını hazırlayın.',
      'DXF veya DWG dosyasını 1:1 ve mm olarak açın. Yalnızca CUT katmanını kesin. ' +
        (withBends && g.count ? 'BEND_UP çizgilerini kapatın. ' : '') +
        'CAM yazılımında takım payını, kenar mesafesini ve parça aralığını kontrol edin.',
    ],
    [
      'Kesin ve çapakları temizleyin.',
      (p.hole ? 'Önce iç delikleri, sonra dış sınırı kesin. ' : 'Dış sınırı kesin. ') +
        'Toplam teorik kesim uzunluğu ' +
        fmt((g.perimeter * p.copies) / 1000, 3) +
        ' m. Delme girişleri bu değere dahil değildir.',
    ],
    g.count
      ? [
          'Deneme bükümü yapın.',
          'Kalıp açıklığını, minimum flanş boyunu, yarıçapı ve geri esnemeyi numuneyle doğrulayın. K faktörünü gerekirse düzeltin. Büküm sırasını takım çarpışma kontrolünden sonra belirleyin.',
        ]
      : ['Düzlüğü kontrol edin.', 'Isı etkisi ve kesim sırasından kaynaklanabilecek çarpılmayı ölçün.'],
    [
      'İlk parçayı ölçün.',
      'Dış ölçüleri, köşeleri ve yüzeyi kontrol edin. Varsa büküm açılarını ve delik merkezlerini doğrulayın. Seri kesime onaydan sonra geçin.',
    ],
  ]
  steps.forEach(([title, body], i) => {
    const y = 376 + i * 73
    text(38, y, '0' + (i + 1), 10, true, orange)
    text(66, y, title, 10.5, true)
    paragraph(y + 17, body, 488, 66, 9.5)
  })
  box(38, 732, 519, 39, '#fff3eb')
  text(
    51,
    756,
    'Yerleşim dikdörtgen dizidir. Stok levha sınırı ve tezgâh uygunluğu kontrol edilmelidir.',
    9,
    true,
    '#a44213',
  )
  return new Uint8Array(doc.output('arraybuffer'))
}
