import React, { useRef, useState, useEffect, useLayoutEffect, useMemo } from 'react'
import { OrthographicCamera, Vector3 } from 'three'
import {
  Box,
  Scan,
  Hand,
  Minus,
  Plus,
  Maximize,
  Minimize,
  Ruler,
  DraftingCompass,
  ScanLine,
  Rotate3D,
} from 'lucide-react'
import { makeRenderer } from './metal'
import { part, fmt } from './part'
import { FlatView, Drawing } from './Views'

const start = { yaw: -0.55, tilt: 0.59, zoom: 1, dx: 0, dy: 0 }
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
const vector = ([x, y, z]) => new Vector3(x, y, z)
function project(p, width, height, view) {
  const { yaw, tilt, zoom, dx, dy } = view
  const g = part(p)
  const eye = new Vector3(Math.sin(yaw) * Math.cos(tilt), -Math.cos(yaw) * Math.cos(tilt), Math.sin(tilt))
  const shiftedX = ((Number(p.edges[1]) - Number(p.edges[3])) * g.off) / 2
  const shiftedY = ((Number(p.edges[2]) - Number(p.edges[0])) * g.off) / 2
  const target = new Vector3(shiftedX, shiftedY, g.h / 2)
  const size = Math.max(g.w, g.d, g.h)
  const baseWidth = Math.abs(Math.cos(start.yaw)) * g.w + Math.abs(Math.sin(start.yaw)) * g.d
  const baseHeight =
    Math.sin(start.tilt) * (Math.abs(Math.sin(start.yaw)) * g.w + Math.abs(Math.cos(start.yaw)) * g.d) +
    g.h * Math.cos(start.tilt)
  const sc =
    Math.min(
      (width * (width < 380 ? 0.63 : width < 580 ? 0.69 : 0.738)) / baseWidth,
      (height * 0.608) / baseHeight,
    ) * zoom
  const yBias = height * 0.014
  const cam = new OrthographicCamera(
    (-width / 2 - dx) / sc,
    (width / 2 - dx) / sc,
    (height / 2 + dy - yBias) / sc,
    (-height / 2 + dy - yBias) / sc,
    0.1,
    size * 6,
  )
  cam.up.set(0, 0, 1)
  cam.position.copy(target).addScaledVector(eye, size * 3)
  cam.lookAt(target)
  cam.updateMatrixWorld()
  const pt = (xyz) => {
    const pt = vector(xyz).project(cam)
    return [((1 + pt.x) * width) / 2, ((1 - pt.y) * height) / 2]
  }
  return { pt, eye, cam, g, sc, shiftedX, shiftedY }
}

function Dimension({ a, b, label, offset = 40, small = false, vertical = false }) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  const length = Math.hypot(dx, dy)
  if (length < 3) return null
  const s = Math.sign(offset)
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI
  const gap = label.length * (small ? 3.25 : 4.25) + 7
  const outside = length < gap * 2 + 30
  const textY = vertical ? 0 : offset
  const flip = angle > 90 || angle < -90
  return (
    <g transform={`translate(${a}) rotate(${angle})`} className="dim">
      <path
        d={`M0 ${s * 5}V${offset + s * 9} M${length} ${s * 5}V${offset + s * 9}`}
        stroke="#586270"
        strokeWidth=".85"
      />
      <g transform={`translate(0 ${offset})`}>
        <path
          d={outside ? `M-9 0H${length + 9}` : `M0 0H${length / 2 - gap}M${length / 2 + gap} 0H${length}`}
          stroke="#394352"
          strokeWidth="1"
        />
        <path d={`M0 0l7 -2v4z M${length} 0l-7 -2v4z`} fill="#394352" />
      </g>
      <text
        fontSize={small ? 11.5 : 14}
        fontWeight="550"
        textAnchor="middle"
        dominantBaseline="central"
        transform={
          vertical
            ? `translate(${length / 2} ${offset + s * (small ? 24 : gap + 1)}) rotate(${-angle})`
            : `translate(${length / 2} ${textY + (outside ? s * 14 : 0)}) rotate(${flip ? 180 : 0})`
        }
      >
        {label}
      </text>
    </g>
  )
}

function Dimensions({ projection, small }) {
  const { g, pt, eye, shiftedX: cx, shiftedY: cy } = projection
  const sx = eye.x > 0 ? 1 : -1,
    sy = eye.y > 0 ? 1 : -1
  const A = (sign) => pt([cx + (sign * g.w) / 2, cy + (sy * g.d) / 2, 0])
  const B = (sign) => pt([cx + (sx * g.w) / 2, cy + (sign * g.d) / 2, 0])
  const z = (height) => pt([cx - (sx * g.w) / 2, cy + (sy * g.d) / 2, height])
  const off = small ? 25 : 43
  const sign = eye.z < 0 ? -1 : 1
  const nearTop = Math.abs(eye.z) > 0.975
  return (
    <g>
      <Dimension a={A(-1)} b={A(1)} label={fmt(g.w) + ' mm'} offset={-sy * off * sign} small={small} />
      <Dimension a={B(-1)} b={B(1)} label={fmt(g.d) + ' mm'} offset={sx * off * sign} small={small} />
      {!nearTop && g.count > 0 && (
        <Dimension
          a={z(0)}
          b={z(g.h)}
          label={fmt(g.h) + ' mm'}
          offset={sx * sy * (small ? 10 : 27)}
          vertical
          small={small}
        />
      )}
    </g>
  )
}
function Cube({ yaw, tilt, update }) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    ct = Math.cos(tilt),
    st = Math.sin(tilt)
  const pos = ([x, y, z]) => [53 + (x * c + y * s) * 24, 53 + ((x * s - y * c) * st - z * ct) * 24]
  const faces = [
    [[0, 0, 1], [1, 0, 0], [0, -1, 0], 'ÜST', 0, Math.PI / 2 - 0.001, st, '#fff'],
    [[0, 0, -1], [1, 0, 0], [0, 1, 0], 'ALT', 0, -Math.PI / 2 + 0.001, -st, '#e2e6eb'],
    [[0, -1, 0], [1, 0, 0], [0, 0, -1], 'ÖN', 0, 0, c * ct, '#f0f2f5'],
    [[0, 1, 0], [-1, 0, 0], [0, 0, -1], 'ARKA', Math.PI, 0, -c * ct, '#e6eaf0'],
    [[1, 0, 0], [0, 1, 0], [0, 0, -1], 'SAĞ', Math.PI / 2, 0, s * ct, '#dce1e7'],
    [[-1, 0, 0], [0, -1, 0], [0, 0, -1], 'SOL', -Math.PI / 2, 0, -s * ct, '#dce1e7'],
  ]
  return (
    <div className="view-cube">
      <svg viewBox="0 0 106 106" aria-label="Görünüş küpü">
        {faces.map(([n, u, v, label, az, el, vis, fill]) => {
          if (vis < 0.001) return null
          const point = (a, b) => pos(n.map((q, i) => q + u[i] * a + v[i] * b))
          const [x, y] = pos(n),
            [ux, uy] = point(1, 0),
            [vx, vy] = point(0, 1)
          return (
            <g key={label} onClick={() => update({ yaw: az, tilt: el, dx: 0, dy: 0 })}>
              <polygon
                stroke="#aab2bf"
                strokeLinejoin="round"
                fill={fill}
                points={[point(-1, -1), point(1, -1), point(1, 1), point(-1, 1)].join(' ')}
              />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                transform={`matrix(${(ux - x) / 24} ${(uy - y) / 24} ${(vx - x) / 24} ${(vy - y) / 24} ${x} ${y})`}
              >
                {label}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
function Axis({ yaw, tilt }) {
  const x = Math.cos(yaw),
    y = Math.sin(yaw),
    t = Math.sin(tilt)
  return (
    <svg className="axis" viewBox="-53 -53 106 106">
      {[
        [x, y * t, 'X', '#e5554e'],
        [y, -x * t, 'Y', '#24a676'],
        [0, -Math.cos(tilt), 'Z', '#367fec'],
      ].map(([u, v, l, col]) => (
        <g key={l} fill={col}>
          <path stroke={col} strokeWidth="1.8" d={`M0 0L${u * 32} ${v * 32}`} />
          <circle cx={u * 32} cy={v * 32} r="2.6" />
          <text
            x={u * 45}
            y={v * 45}
            dominantBaseline="central"
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="680"
          >
            {l}
          </text>
        </g>
      ))}
      <circle r="3.5" fill="#737e8d" stroke="white" />
    </svg>
  )
}
function Model({ projection, p, width, height, dimensions }) {
  const ref = useRef(),
    renderer = useRef()
  useLayoutEffect(() => {
    renderer.current = makeRenderer(ref.current)
    return () => renderer.current.dispose()
  }, [])
  const { pt, g, cam, eye, sc } = projection
  useLayoutEffect(() => {
    renderer.current.draw(p, cam, width, height, eye)
  }, [p, cam, width, height, eye])
  const points = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]
    .map(([x, y]) => pt([(x * g.x) / 2, (y * g.y) / 2, 0]))
    .join(' ')
  const spread = Math.min(g.x, g.y) * sc * 0.03
  return (
    <>
      <svg width={width} height={height} className="layer shadow" opacity={clamp(eye.z * 3, 0, 1)}>
        <polygon
          points={points}
          transform={`translate(1 ${spread * 1.1})`}
          fill="#202939"
          opacity=".25"
          style={{ filter: `blur(${spread * 1.55}px)` }}
        />
        <polygon
          points={points}
          transform={`translate(0 ${spread * 0.36})`}
          fill="#111a2a"
          opacity=".41"
          style={{ filter: `blur(${spread * 0.54}px)` }}
        />
      </svg>
      <canvas ref={ref} className="layer metal" aria-label="Etkileşimli üç boyutlu sac modeli" />
      {dimensions && (
        <svg className="layer" width={width} height={height}>
          <Dimensions projection={projection} small={width < 640} />
        </svg>
      )}
    </>
  )
}
export default function Viewport({ p, name, expanded, setExpanded, mode, setMode }) {
  const stage = useRef(),
    drag = useRef(),
    pointers = useRef(new Map())
  const [[width, height], resize] = useState([800, 600])
  const [view, setView] = useState(start)
  const [hand, setHand] = useState(false),
    [dims, setDims] = useState(true)
  const update = (patch) => setView((v) => ({ ...v, ...patch }))
  const zoom = (by) => setView((v) => ({ ...v, zoom: clamp(v.zoom * by, 0.2, 5) }))
  useLayoutEffect(() => {
    const el = stage.current
    const ob = new ResizeObserver(() => resize([el.clientWidth, el.clientHeight]))
    ob.observe(el)
    const wheel = (e) => {
      e.preventDefault()
      zoom(Math.exp(-e.deltaY * 0.001))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      ob.disconnect()
      el.removeEventListener('wheel', wheel)
    }
  }, [])
  useEffect(() => {
    setView(start)
    setHand(false)
  }, [mode])
  const projection = useMemo(() => project(p, width, height, view), [p, width, height, view])
  const getPinch = () => {
    const [a, b] = pointers.current.values()
    return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0
  }
  const down = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, [e.clientX, e.clientY])
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      view,
      pan: hand || e.button !== 0 || e.shiftKey || mode !== 0,
      pinch: getPinch(),
    }
  }
  const move = (e) => {
    if (!pointers.current.has(e.pointerId) || !drag.current) return
    pointers.current.set(e.pointerId, [e.clientX, e.clientY])
    const { x, y, view: v, pan, pinch } = drag.current
    const dx = e.clientX - x,
      dy = e.clientY - y
    if (pinch) update({ zoom: clamp((v.zoom * getPinch()) / pinch, 0.2, 5) })
    else if (pan) update({ dx: v.dx + dx, dy: v.dy + dy })
    else update({ yaw: v.yaw - dx * 0.008, tilt: clamp(v.tilt + dy * 0.008, -1.5707, 1.5707) })
  }
  const end = (e) => {
    pointers.current.delete(e.pointerId)
    drag.current = null
  }
  const fit = () => setView(start)
  const { zoom: z, dx, dy } = view
  const btn = (title, action, Icon, active = false) => (
    <button
      type="button"
      aria-label={title}
      title={title}
      className={active ? 'active' : ''}
      onClick={action}
    >
      <Icon size={18} />
    </button>
  )
  return (
    <section className="viewport">
      <div
        ref={stage}
        className={'stage ' + (mode || hand ? 'pan' : '')}
        onContextMenu={(e) => e.preventDefault()}
        onDoubleClick={fit}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        {mode === 0 ? (
          <Model {...{ projection, p, width, height, dimensions: dims }} />
        ) : (
          <div
            className="layer drawing-layer"
            style={{ transform: `translate(${dx}px,${dy}px) scale(${z})` }}
          >
            {mode === 1 ? <FlatView p={p} dims={dims} /> : <Drawing p={p} name={name} dims={dims} />}
          </div>
        )}
      </div>
      <nav className="mode-switch float" aria-label="Görünüm">
        {[
          [Box, '3B Model'],
          [ScanLine, 'Düz Açınım'],
          [DraftingCompass, 'Teknik Çizim'],
        ].map(([Icon, label], i) => (
          <button key={i} className={mode === i ? 'selected' : ''} onClick={() => setMode(i)}>
            <Icon size={17} />
            {label}
          </button>
        ))}
      </nav>
      {!mode && (
        <>
          <Cube {...view} update={update} />
          <Axis {...view} />
        </>
      )}
      <div className="tools float">
        {mode === 0 && btn('Döndür', () => setHand(false), Rotate3D, !hand)}
        {btn('Kaydır', () => setHand(!hand), Hand, hand || mode !== 0)}
        <i />
        {btn('Uzaklaştır', () => zoom(1 / 1.2), Minus)}
        <button
          className="zoom"
          title="Yakınlaştırmayı sıfırla"
          onClick={() => update({ zoom: 1, dx: 0, dy: 0 })}
        >
          %{Math.round(z * 100)}
        </button>
        {btn('Yakınlaştır', () => zoom(1.2), Plus)}
        {btn('Görünümü sıfırla', fit, Scan)}
        <i />
        {btn(dims ? 'Ölçüleri gizle' : 'Ölçüleri göster', () => setDims(!dims), Ruler, dims)}
        {btn(expanded ? 'Daralt' : 'Tam ekran', () => setExpanded(!expanded), expanded ? Minimize : Maximize)}
      </div>
    </section>
  )
}
