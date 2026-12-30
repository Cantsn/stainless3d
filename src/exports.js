import { part } from './part.js'
import { sheetGeometry } from './model.js'
import { Mesh } from 'three'
import { STLExporter } from 'three/addons/exporters/STLExporter.js'
import { strToU8, zipSync } from 'fflate'

export const formats = [
  ['pdf', 'Üretim raporu', 'Ölçülü teknik çizim, açınım ve işlem sırası'],
  ['dxf', 'Kesim çizimi', '1:1 ölçekli kapalı kontur ve katmanlar'],
  ['dwg', 'AutoCAD çizimi', 'Düz açınım ve çoğaltma'],
  ['svg', 'Vektörel açınım', 'Milimetre cinsinden düz yerleşim'],
  ['stl', '3B model', 'Tek parçanın katlanmış üçgen ağı'],
  ['json', 'Forma projesi', 'Ölçüleri saklayın ve tekrar düzenleyin'],
]
function svg(p, withBends) {
  const { nw, nd, positions, contour, bends, holes } = part(p)
  const tile = ([x, y]) =>
    `<g transform="translate(${x} ${y})"><polygon points="${contour.join(' ')}"/>` +
    holes.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="${p.hole / 2}"/>`).join('') +
    '</g>'
  const fold = ([x, y]) =>
    `<g transform="translate(${x} ${y})">` +
    bends.map((b) => `<path d="M${b.from}L${b.to}"/>`).join('') +
    '</g>'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${nw}mm" height="${nd}mm" viewBox="0 0 ${nw} ${nd}" fill="none" stroke-width="0.15">
  <g transform="translate(0 ${nd}) scale(1 -1)">
    <g id="CUT" stroke="black">${positions.map(tile).join('')}</g>
    ${withBends ? `<g id="BEND_UP" stroke="red" stroke-dasharray="3 2">${positions.map(fold).join('')}</g>` : ''}
  </g>
</svg>`
}
export async function output(type, project, withBends = true) {
  const { p } = project
  switch (type) {
    case 'json':
      return strToU8(JSON.stringify(project, null, 2))
    case 'svg':
      return strToU8(svg(p, withBends))
    case 'pdf':
      return (await import('./pdf.js')).pdf(project, withBends)
    case 'stl': {
      const mesh = new Mesh(sheetGeometry(p))
      const data = new STLExporter().parse(mesh, { binary: true })
      mesh.geometry.dispose()
      return new Uint8Array(data.buffer)
    }
    case 'dxf':
      return strToU8((await import('./cad.js')).dxf(p, withBends))
    case 'dwg': {
      if (import.meta.env.PROD) {
        const { downloadDwg } = await import('./dwg-client.js')
        return downloadDwg(p, withBends)
      }
      const res = await fetch('/api/dwg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ p, withBends }),
      })
      const bytes = new Uint8Array(await res.arrayBuffer())
      if (!res.ok || !['AC1018', 'AC1021'].includes(String.fromCharCode(...bytes.slice(0, 6))))
        throw Error('DWG dönüştürme servisine erişilemedi. Diğer biçimleri tek tek indirebilirsiniz.')
      return bytes
    }
    case 'zip': {
      const data = {}
      for (const [format] of formats) data['forma.' + format] = await output(format, project, withBends)
      data['OKU.txt'] = strToU8(
        'Forma · ' +
          project.name +
          '\r\n\r\nBirim mm. Kesimden önce PDF raporundaki ölçü, malzeme, büküm payı ve takım uygunluğunu doğrulayın.\r\nCUT kesim katmanıdır. ' +
          (withBends
            ? 'BEND_UP büküm eksenidir. Bu katmanı KESMEYİN.'
            : 'Büküm çizgileri kesim dosyasına eklenmedi.') +
          '\r\nSTL tek parçadır. DXF, DWG ve SVG ' +
          p.copies +
          ' adet içerir.\r\n',
      )
      return zipSync(data)
    }
    default:
      throw Error('Desteklenmeyen biçim.')
  }
}
export function saveBytes(data, name, type) {
  const url = URL.createObjectURL(
    new Blob([data], {
      type:
        { pdf: 'application/pdf', zip: 'application/zip', json: 'application/json', svg: 'image/svg+xml' }[
          type
        ] || 'application/octet-stream',
    }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = (name.replace(/[^a-zA-Z0-9_.çğışöüİÇĞŞÖÜ-]/g, '_') || 'Forma') + '.' + type
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
