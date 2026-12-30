import { DxfWriter, point3d, point2d, Units, Colors, LWPolylineFlags } from '@tarikjabiri/dxf'
import { part } from './part.js'

export function dxf(p, withBends = true) {
  const g = part(p),
    doc = new DxfWriter()
  doc.setUnits(Units.Millimeters)
  doc.addLayer('CUT', Colors.White, 'Continuous')
  if (withBends) doc.addLayer('BEND_UP', Colors.Red, 'Continuous')
  for (const [x, y] of g.positions) {
    const pt = ([a, b]) => point3d(x + a, y + b, 0)
    doc.addLWPolyline(
      g.contour.map(([a, b]) => ({ point: point2d(x + a, y + b) })),
      { layerName: 'CUT', flags: LWPolylineFlags.Closed },
    )
    for (const h of g.holes) doc.addCircle(pt(h), p.hole / 2, { layerName: 'CUT' })
    if (withBends) for (const b of g.bends) doc.addLine(pt(b.from), pt(b.to), { layerName: 'BEND_UP' })
  }
  return doc.stringify() + '\n'
}
