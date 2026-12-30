import React from 'react'
import { preview } from './thumbnail'
import { diagram } from './diagram'
import { part, fmt, materials } from './part'
export function Diagram({ p, view, dims, multi, W, H }) {
  return diagram(p, view, W, H, dims, multi).map(({ pts, style, close, x, y, r, label, rot, size }, i) => {
    const props = { key: i, className: 'line-' + style }
    if (style === 'preview') return <image key={i} href={preview(p)} x={x} y={y} width={size} height={size} />
    if (label)
      return (
        <text
          key={i}
          className={props.className}
          textAnchor="middle"
          dominantBaseline="central"
          transform={`translate(${x} ${y}) rotate(${rot})`}
        >
          {label}
        </text>
      )
    if (r) return <circle key={i} className="cut-hole" cx={x} cy={y} r={r} />
    return <path key={i} className={props.className} d={'M' + pts.join('L') + (close ? 'Z' : '')} />
  })
}
export function FlatView({ p, dims }) {
  return (
    <div className="flat-wrap">
      <svg viewBox="0 0 880 570" className="blueprint">
        <Diagram p={p} view="flat" dims={dims} multi W={880} H={570} />
      </svg>
      <div className="legend">
        <i />
        Kesim
        {part(p).count > 0 && (
          <>
            <i />
            Büküm çizgisi
          </>
        )}
        {p.copies > 1 && <> · {p.copies} adet</>}
      </div>
    </div>
  )
}
export function Drawing({ p, name, dims }) {
  const g = part(p)
  return (
    <div className="drawing-paper">
      <svg viewBox="0 0 920 620" className="blueprint">
        <rect x="20" y="20" width="880" height="580" fill="none" stroke="#8191a4" />
        <g transform="translate(20 20)">
          <Diagram p={p} view="drawing" W={880} H={484} dims={dims} />
        </g>
        <path d="M20 504H900 M20 552H900 M470 504V600 M700 504V600" stroke="#8191a4" />
        {[
          [37, 535, name.slice(0, 34)],
          [490, 535, materials[p.material].name],
          [720, 535, 't = ' + fmt(p.t) + ' mm'],
          [
            37,
            582,
            g.count
              ? g.count +
                ' × ' +
                fmt(p.angle) +
                '°   /   R ' +
                fmt(p.radius) +
                '   /   Pah ' +
                fmt(g.c) +
                ' mm'
              : 'Düz plaka',
          ],
          [490, 582, p.hole ? '4 × Ø' + fmt(p.hole) + ' mm' : 'Delik yok'],
          [720, 582, 'Birim   mm'],
        ].map(([x, y, t], i) => (
          <text className="line-note" x={x} y={y} key={i}>
            {t}
          </text>
        ))}
      </svg>
    </div>
  )
}
