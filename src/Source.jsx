import React, { useState, useRef } from 'react'
import { Image, UploadCloud, Type, PenTool, ArrowRight, Trash2, Scan, Check } from 'lucide-react'
import { materials, parseText, part, fmt, edgeNames } from './part'
import { Modal, Field } from './Controls'

// Estimate a silhouette against the median border color. A user may correct
// all four corners and supply a known length before applying the measurements.
function silhouette(img) {
  const canvas = document.createElement('canvas')
  const scale = 400 / Math.max(img.width, img.height)
  const W = (canvas.width = Math.max(1, Math.round(scale * img.width)))
  const H = (canvas.height = Math.max(1, Math.round(scale * img.height)))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, W, H)
  ctx.drawImage(img, 0, 0, W, H)
  const data = ctx.getImageData(0, 0, W, H).data
  const border = [[], [], []]
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (y === 0 || x === 0 || x === W - 1 || y === H - 1)
        border.forEach((a, c) => a.push(data[4 * (y * W + x) + c]))
  const bg = border.map((a) => a.sort((a, b) => a - b)[a.length >> 1])
  const nx = Array(W).fill(0),
    ny = Array(H).fill(0),
    foreground = []
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = 4 * (y * W + x)
      if (Math.hypot(...bg.map((m, j) => data[i + j] - m)) > 52) {
        nx[x]++
        ny[y]++
        if (!(x % 3 || y % 3)) foreground.push([x, y])
      }
    }
  const bounds = (a, n) => {
    const min = a.findIndex((v) => v > n * 0.05),
      max = a.findLastIndex((v) => v > n * 0.05)
    return max - min < a.length * 0.08 ? [0.07, 0.93] : [min / a.length, (max + 1) / a.length]
  }
  const [l, r] = bounds(nx, H),
    [t, b] = bounds(ny, W)
  // Fit an oriented bounding rectangle to the detected foreground.
  const samples = foreground.filter(([x, y]) => x >= l * W && x <= r * W && y >= t * H && y <= b * H)
  let area = (r - l) * (b - t) * W * H,
    corners = [
      [l, t],
      [r, t],
      [r, b],
      [l, b],
    ]
  if (samples.length < 80) return corners
  for (let deg = -44; deg <= 44; deg += 2) {
    const c = Math.cos((deg * Math.PI) / 180),
      s = Math.sin((deg * Math.PI) / 180)
    let left = Infinity,
      right = -Infinity,
      top = Infinity,
      bottom = -Infinity
    for (const [x, y] of samples) {
      const u = c * x + s * y,
        v = -s * x + c * y
      left = Math.min(u, left)
      right = Math.max(u, right)
      top = Math.min(v, top)
      bottom = Math.max(v, bottom)
    }
    const score = (right - left) * (bottom - top)
    if (score < area) {
      area = score
      const clip = (n) => Math.min(1, Math.max(0, n))
      corners = [
        [left, top],
        [right, top],
        [right, bottom],
        [left, bottom],
      ].map(([u, v]) => [clip((c * u - s * v) / W), clip((s * u + c * v) / H)])
    }
  }
  return corners
}
function ImageMeasure({ image, setImage, p, close, apply }) {
  const [pts, change] = useState(image.pts),
    [val, setVal] = useState(p),
    [error, setError] = useState('')
  const drag = useRef(null)
  const distance = (a, b) => Math.hypot((pts[a][0] - pts[b][0]) * image.w, (pts[a][1] - pts[b][1]) * image.h)
  const ratio = (distance(0, 3) + distance(1, 2)) / (distance(0, 1) + distance(3, 2))
  const approx = Math.round(val.width * ratio * 10) / 10
  const set = (diff) => {
    setVal({ ...val, ...diff })
    setError('')
  }
  const send = () => {
    try {
      part(val)
      setImage({ ...image, pts })
      apply(val)
      close()
    } catch (e) {
      setError(e.message)
    }
  }
  return (
    <Modal
      title="Görselden ölçülendir"
      sub="Dört noktayı dış köşelere sürükleyin. Üst kenarın gerçek genişliğini girin."
      close={close}
      wide
    >
      <div
        className="photo"
        style={{ aspectRatio: image.w / image.h, width: 'min(100%, ' + (image.w / image.h) * 32 + 'vh)' }}
        onPointerMove={(e) => {
          if (drag.current == null) return
          const box = e.currentTarget.getBoundingClientRect(),
            clip = (n) => Math.min(1, Math.max(0, n))
          change(
            pts.map((c, j) =>
              j === drag.current
                ? [clip((e.clientX - box.left) / box.width), clip((e.clientY - box.top) / box.height)]
                : c,
            ),
          )
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <img src={image.url} alt="Parça referansı" draggable={false} />
        <svg viewBox="0 0 1 1" preserveAspectRatio="none">
          <polygon
            points={pts.join(' ')}
            fill="#ff5d1420"
            stroke="#ff621d"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {pts.map(([x, y], i) => (
          <button
            key={i}
            className="corner"
            style={{ left: x * 100 + '%', top: y * 100 + '%' }}
            aria-label={i + 1 + '. köşe'}
            onPointerDown={(e) => {
              e.target.setPointerCapture(e.pointerId)
              drag.current = i
            }}
          />
        ))}
      </div>
      <div className="fields photo-fields">
        {[
          ['Genişlik', 'width'],
          ['Derinlik', 'depth'],
          ['Yükseklik', 'height'],
          ['Sac kalınlığı', 't'],
        ].map(([label, field]) => (
          <Field key={field} label={label} field={field} p={val} patch={set} />
        ))}
      </div>
      <button
        className="inline-link"
        disabled={!Number.isFinite(approx)}
        onClick={() => set({ depth: approx })}
      >
        Görsel oranını kullan · {fmt(approx)} mm derinlik
      </button>
      <p className="assist">
        Oran tahmini üstten çekilmiş görseller içindir. Perspektifli fotoğraflarda gerçek derinliği girin.
        Yükseklik, kalınlık ve bükümleri ayrıca doğrulayın.
      </p>
      <p className="assist">Bükülecek kenarlar</p>
      <div className="edge-btns">
        {edgeNames.map((n, i) => (
          <button
            key={i}
            className={val.edges[i] ? 'on' : ''}
            onClick={() => set({ edges: val.edges.map((on, j) => (i === j ? !on : on)) })}
          >
            {n}
          </button>
        ))}
      </div>
      {error && <p className="caution">{error}</p>}
      <footer>
        <button className="secondary" onClick={close}>
          Vazgeç
        </button>
        <button className="primary" onClick={send}>
          Modeli oluştur
          <ArrowRight />
        </button>
      </footer>
    </Modal>
  )
}
function Sketch({ p, apply }) {
  const [a, setA] = useState(null),
    [b, setB] = useState(null)
  const [edges, toggle] = useState(p.edges)
  const drag = useRef(false)
  const pt = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    return [
      Math.min(28, Math.max(0, Math.round((28 * (e.clientX - box.left)) / box.width))),
      Math.min(14, Math.max(0, Math.round((14 * (e.clientY - box.top)) / box.height))),
    ]
  }
  const valid = a && b && a[0] !== b[0] && a[1] !== b[1]
  const width = valid ? Math.abs(a[0] - b[0]) * 10 : p.width
  const depth = valid ? Math.abs(a[1] - b[1]) * 10 : p.depth
  const X = valid ? Math.min(a[0], b[0]) * 10 : 38,
    Y = valid ? Math.min(a[1], b[1]) * 10 : 21
  const w = valid ? width : 204,
    h = valid ? depth : 98
  const pts = [
    [X, Y + h],
    [X + w, Y + h],
    [X + w, Y],
    [X, Y],
  ]
  return (
    <>
      <svg
        className="sketch"
        viewBox="0 0 280 140"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = true
          setA(pt(e))
          setB(null)
        }}
        onPointerMove={(e) => {
          if (drag.current) setB(pt(e))
        }}
        onPointerUp={() => (drag.current = false)}
        onPointerCancel={() => (drag.current = false)}
      >
        <defs>
          <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M0 10V0H10" stroke="#d5dce6" strokeWidth="1" fill="none" />
          </pattern>
        </defs>
        <rect width="280" height="140" fill="url(#grid)" />
        <polygon points={pts.join(' ')} fill="#fff7f0a8" />
        {pts.map(([x, y], i) => (
          <line
            key={i}
            x1={x}
            y1={y}
            x2={pts[(i + 1) % 4][0]}
            y2={pts[(i + 1) % 4][1]}
            stroke={edges[i] ? '#fa601e' : '#697889'}
            strokeWidth={edges[i] ? 3 : 1.6}
          />
        ))}
        <text x={X + w / 2} y={Y + h / 2 + 4} textAnchor="middle">
          {fmt(width)} × {fmt(depth)} mm
        </text>
      </svg>
      <p className="assist">Sürükleyerek tabanı çizin (1 kare = 10 mm). Bükülecek kenarları seçin.</p>
      <div className="edge-btns">
        {edgeNames.map((n, i) => (
          <button
            key={i}
            className={edges[i] ? 'on' : ''}
            onClick={() => toggle(edges.map((on, j) => (i === j ? !on : on)))}
          >
            {n}
          </button>
        ))}
      </div>
      <button className="primary apply" onClick={() => apply({ width, depth, edges })}>
        Çizimi uygula
        <ArrowRight />
      </button>
    </>
  )
}

export function Source({ source, setSource, image, setImage, p, patch, notify, showModel }) {
  const input = useRef()
  const [drag, setDrag] = useState(false),
    [measure, open] = useState(false),
    [text, describe] = useState('')
  const recognized = source === 1 ? parseText(text) : {}
  const property = {
    width: 'Genişlik',
    depth: 'Derinlik',
    height: 'Yükseklik',
    t: 'Kalınlık',
    k: 'K',
    radius: 'İç yarıçap',
    chamfer: 'Pah',
    angle: 'Açı',
    hole: 'Delik çapı',
  }
  const apply = (diff) => {
    if (patch(diff)) {
      notify('Model güncellendi. Üretimden önce ölçüleri doğrulayın.')
      showModel()
    }
  }
  const upload = (file) => {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)
      return notify('En fazla 10 MB boyutunda PNG, JPG veya WEBP yükleyin.', true)
    const img = new window.Image(),
      url = URL.createObjectURL(file)
    img.onload = () => {
      if (image) URL.revokeObjectURL(image.url)
      setImage({ url, name: file.name, w: img.width, h: img.height, pts: silhouette(img) })
      open(true)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      notify('Görsel açılamadı.', true)
    }
    img.src = url
  }
  return (
    <>
      <div className="source-tabs">
        {[
          [Image, 'Görsel'],
          [Type, 'Metin'],
          [PenTool, 'Çizim'],
        ].map(([Icon, label], i) => (
          <button key={i} className={source === i ? 'selected' : ''} onClick={() => setSource(i)}>
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>
      {source === 0 && (
        <>
          <input
            hidden
            type="file"
            accept="image/jpeg,image/png,image/webp"
            ref={input}
            onChange={(e) => {
              upload(e.target.files[0])
              e.target.value = ''
            }}
          />
          {image ? (
            <div className="photo-thumb">
              <button onClick={() => open(true)}>
                <img src={image.url} alt="Yüklenen parça" />
                <span>
                  <Scan size={14} /> Ölçülendir
                </span>
              </button>
              <button
                className="icon"
                aria-label="Görseli kaldır"
                onClick={() => {
                  URL.revokeObjectURL(image.url)
                  setImage(null)
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ) : (
            <button
              className={'drop' + (drag ? ' dragging' : '')}
              onClick={() => input.current.click()}
              onDragOver={(e) => {
                e.preventDefault()
                setDrag(true)
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDrag(false)
                upload(e.dataTransfer.files[0])
              }}
            >
              <div className="upload">
                <UploadCloud size={23} />
              </div>
              <span>
                <b>Görsel yükle</b> veya sürükle
              </span>
              <small>PNG, JPG, WEBP · Maks. 10 MB</small>
            </button>
          )}
          {measure && image && <ImageMeasure {...{ image, setImage, p, apply }} close={() => open(false)} />}
        </>
      )}
      {source === 1 && (
        <>
          <textarea
            placeholder="Örn. 400 × 260 × 30 mm, 2 mm alüminyum tepsi, iç yarıçap 3 mm"
            aria-label="Parça tarifi"
            rows="4"
            value={text}
            onChange={(e) => describe(e.target.value)}
          />
          <p className="assist">
            Genişlik × derinlik × yükseklik yazın. Tepsi, U profil, L profil ve düz plaka desteklenir.
            Eşleşmeyen alanlar değişmez.
          </p>
          {text.trim() && (
            <div className="recognized" aria-live="polite">
              {Object.entries(recognized).map(([key, val]) => (
                <span key={key}>
                  <Check size={13} />
                  {key === 'material'
                    ? materials[val].name
                    : key === 'edges'
                      ? val.filter(Boolean).length + ' büküm'
                      : property[key] +
                        ' ' +
                        fmt(val, 3) +
                        (key === 'angle' ? '°' : key === 'k' ? '' : ' mm')}
                </span>
              ))}
              {!Object.keys(recognized).length && <p>Ölçü, malzeme veya parça türü girin.</p>}
            </div>
          )}
          <button
            className="primary apply"
            onClick={() => {
              const diff = recognized
              if (!Object.keys(diff).length)
                return notify('Ölçü, malzeme veya desteklenen parça türü bulunamadı.', true)
              apply(diff)
            }}
          >
            Modeli oluştur
            <ArrowRight />
          </button>
        </>
      )}
      {source === 2 && <Sketch p={p} apply={apply} />}
    </>
  )
}
