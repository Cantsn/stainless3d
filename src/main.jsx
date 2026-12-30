import React, { useState, useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import {
  FolderOpen,
  Pencil,
  CloudCheck,
  Undo2,
  Redo2,
  Download,
  ChevronDown,
  ChevronRight,
  Check,
  X,
  FileText,
  Plus,
  Settings2,
  RotateCcw,
  SlidersHorizontal,
  Weight,
  Box,
  FoldVertical,
  ScanLine,
  SquareDashed,
  ArrowRight,
  Trash2,
  Upload,
  TriangleAlert,
} from 'lucide-react'
import { Field, Modal } from './Controls'
import { defaults, part, fmt, materials, edgeNames, safeProject } from './part'
import Viewport from './Viewport'
import { Source } from './Source'
import { ExportDialog, ReportDialog } from './Report'
import './style.css'

const sample = { name: 'Bükümlü Sac Tepsi', p: defaults }
function loadProject() {
  try {
    return safeProject(JSON.parse(localStorage.getItem('forma/current')))
  } catch {
    return sample
  }
}
function loadFiles() {
  try {
    return JSON.parse(localStorage.getItem('forma/projects'))?.map(safeProject) || []
  } catch {
    return []
  }
}
function Parameters({ p, patch, open }) {
  const [more, setMore] = useState(false)
  const enabled = p.edges.includes(true)
  const f = (label, field, unit, disabled) => <Field {...{ p, label, field, unit, patch, disabled }} />
  return (
    <section className="params">
      <div className="section-title">
        <h2>Parça Parametreleri</h2>
        <button
          className="icon reset"
          title="Parametreleri sıfırla"
          aria-label="Parametreleri sıfırla"
          onClick={() => open('reset')}
        >
          <RotateCcw size={16} />
        </button>
      </div>
      <label className="field">
        <span>Malzeme</span>
        <div className="select-wrap">
          <div className={'swatch ' + p.material} />
          <select
            aria-label="Malzeme"
            value={p.material}
            onChange={(e) => patch({ material: e.target.value })}
          >
            {Object.entries(materials).map(([k, m]) => (
              <option key={k} value={k}>
                {m.name}
              </option>
            ))}
          </select>
          <ChevronDown size={16} />
        </div>
      </label>
      <div className="fields">
        {f('Genişlik', 'width')}
        {f('Derinlik', 'depth')}
        {f('Yükseklik', 'height', 'mm', !enabled)}
        {f('Sac kalınlığı', 't')}
        {f('Büküm açısı', 'angle', '°', !enabled)}
        {f('İç yarıçap', 'radius', 'mm', !enabled)}
      </div>
      <button className="advanced" aria-expanded={more} onClick={() => setMore(!more)}>
        <SlidersHorizontal size={16} />
        Gelişmiş ayarlar
        <ChevronDown className={more ? 'up' : ''} size={15} />
      </button>
      {more && (
        <div className="extra">
          <span>Bükülecek kenarlar</span>
          <div className="edge-btns">
            {edgeNames.map((n, i) => (
              <button
                key={i}
                className={p.edges[i] ? 'on' : ''}
                onClick={() => patch({ edges: p.edges.map((on, j) => (i === j ? !on : on)) })}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="fields">
            {f('K faktörü', 'k', '', !enabled)}
            {f('Uç pahı', 'chamfer', 'mm', !enabled)}
            {f('4 delik · çap', 'hole')}
            {f('Merkez payı', 'inset', 'mm', !p.hole)}
          </div>
          <p className="assist">
            Delik merkezleri düz tabanın teğet çizgilerinden ölçülür. Delikleri kapatmak için çapı sıfırlayın.
          </p>
          {enabled && part(p).c < p.chamfer && (
            <p className="caution">Uygulanan pah, kenara sığması için {fmt(part(p).c)} mm ile sınırlandı.</p>
          )}
        </div>
      )}
    </section>
  )
}

function Stats({ p }) {
  const g = part(p)
  const items = [
    [Weight, 'Ağırlık', fmt(g.weight, g.weight < 0.1 ? 4 : 2) + ' kg'],
    [SquareDashed, 'Net alan', fmt(g.area / 100, 1) + ' cm²'],
    [FoldVertical, 'Büküm sayısı', g.count + ' adet'],
    [ScanLine, 'Açınım ölçüsü', fmt(g.fw, 1) + ' × ' + fmt(g.fd, 1) + ' mm'],
  ]
  return (
    <div className="stats">
      {items.map(([Icon, label, v]) => (
        <div key={label} className="stat">
          <div className="stat-ico">
            <Icon size={20} />
          </div>
          <div>
            <small>{label}</small>
            <strong>{v}</strong>
          </div>
        </div>
      ))}
    </div>
  )
}

function Projects({ project, files, save, load, close }) {
  const input = useRef()
  const [deleteIndex, del] = useState(null),
    [error, warn] = useState(false)
  async function upload(e) {
    try {
      const file = e.target.files[0]
      if (!file) return
      if (file.size > 100000) throw Error()
      const next = safeProject(JSON.parse(await file.text()))
      const original = next.name.slice(0, 42)
      let i = 2
      while (files.some((f) => f.name === next.name)) next.name = original + ' (' + i++ + ')'
      load(next)
    } catch {
      warn(true)
    }
    e.target.value = ''
  }
  return (
    <Modal title="Projelerim" sub="Projeler bu tarayıcıda saklanır." close={close}>
      <div className="project-list">
        {files.map((f, i) => (
          <div key={i}>
            <button onClick={() => load(f)}>
              <Box size={19} />
              <span>
                {f.name}
                <small>
                  {fmt(f.p.width)} × {fmt(f.p.depth)} mm · {materials[f.p.material].name}
                </small>
              </span>
            </button>
            {deleteIndex === i ? (
              <>
                <button
                  className="danger"
                  onClick={() => {
                    save(files.filter((_, j) => i !== j))
                    del(null)
                  }}
                >
                  Sil
                </button>
                <button className="icon" onClick={() => del(null)}>
                  <X size={15} />
                </button>
              </>
            ) : (
              <button
                disabled={f.name === project.name}
                title={f.name === project.name ? 'Açık proje' : 'Projeyi sil'}
                aria-label="Projeyi sil"
                className="icon"
                onClick={() => del(i)}
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        ))}
        {!files.length && <p>Henüz kayıtlı bir proje yok.</p>}
      </div>
      {error && (
        <p className="caution" role="alert">
          Geçerli bir Forma JSON dosyası seçin.
        </p>
      )}
      <input type="file" accept=".json" hidden onChange={upload} ref={input} />
      <footer>
        <button className="secondary" onClick={() => input.current.click()}>
          <Upload />
          JSON aç
        </button>
        <button
          className="primary"
          onClick={() => {
            let i = 1
            while (files.some((f) => f.name === 'Yeni Parça ' + i)) i++
            load({ name: 'Yeni Parça ' + i, p: { ...defaults, edges: [false, false, false, false] } })
          }}
        >
          <Plus />
          Yeni proje
        </button>
      </footer>
    </Modal>
  )
}

function App() {
  const [project, setProject] = useState(loadProject),
    [files, setFiles] = useState(loadFiles)
  const [undo, setUndo] = useState([]),
    [redo, setRedo] = useState([])
  const [saved, setSaved] = useState(true),
    [modal, open] = useState(''),
    [message, setMessage] = useState(null)
  const [expanded, setExpanded] = useState(false),
    [menu, setMenu] = useState(false)
  const [mode, setMode] = useState(0),
    [source, setSource] = useState(0)
  const [image, setImage] = useState(null)
  const timer = useRef()
  const { name, p } = project
  const notify = (msg, error = false) => {
    setMessage({ msg, error })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMessage(null), 4200)
  }
  const save = (list) => {
    setFiles(list)
    try {
      localStorage.setItem('forma/projects', JSON.stringify(list))
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }
  useEffect(() => {
    save([project, ...files.filter((f) => f.name !== project.name)])
    try {
      localStorage.setItem('forma/current', JSON.stringify(project))
    } catch {
      setSaved(false)
    }
  }, [project])
  function change(next) {
    if (JSON.stringify(next) === JSON.stringify(project)) return
    setUndo((h) => [...h.slice(-49), project])
    setRedo([])
    setProject(next)
  }
  const patch = (diff) => {
    const next = { ...p, ...diff }
    try {
      part(next)
    } catch (e) {
      notify(e.message, true)
      return false
    }
    change({ name, p: next })
    return true
  }
  const back = () => {
    if (undo.length) {
      setProject(undo.at(-1))
      setUndo(undo.slice(0, -1))
      setRedo([...redo, project])
    }
  }
  const forward = () => {
    if (redo.length) {
      setProject(redo.at(-1))
      setRedo(redo.slice(0, -1))
      setUndo([...undo, project])
    }
  }
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape' && !modal) {
        setExpanded(false)
        setMenu(false)
      }
      if (modal || e.target.closest('input,textarea')) return
      if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
        e.preventDefault()
        if (e.shiftKey || e.key === 'y') forward()
        else back()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const close = () => open('')
  const load = (next) => {
    if (image) URL.revokeObjectURL(image.url)
    setProject(next)
    setUndo([])
    setRedo([])
    setMode(0)
    setSource(0)
    setImage(null)
    close()
  }
  const [newName, rename] = useState('')
  const editName = () => {
    rename(name)
    open('rename')
  }
  return (
    <div className={'app' + (expanded ? ' expanded' : '') + (menu ? ' mobile-open' : '')}>
      <header className="app-header">
        <button className="mobile icon" aria-label="Tasarım paneli" onClick={() => setMenu(!menu)}>
          <Settings2 size={21} />
        </button>
        <div className="brand">
          <img src={import.meta.env.BASE_URL + 'forma.svg'} alt="" />
          Forma
        </div>
        <div className="separator" />
        <button className="projects" onClick={() => open('projects')}>
          <FolderOpen size={18} />
          <span>Projelerim</span>
        </button>
        <ChevronRight size={15} className="crumb" />
        <button className="project-name" onClick={editName}>
          <span>{name}</span>
          <Pencil size={14} />
        </button>
        <div className="spacer" />
        <div className="saved" title="Yerel tarayıcı depolaması">
          <CloudCheck size={18} />
          {saved ? 'Kaydedildi' : 'Kayıt yapılamadı'}
        </div>
        <div className="separator" />
        <button
          className="icon"
          aria-label="Geri al"
          title="Geri al (Ctrl+Z)"
          onClick={back}
          disabled={!undo.length}
        >
          <Undo2 size={19} />
        </button>
        <button
          className="icon"
          aria-label="Yinele"
          title="Yinele (Ctrl+Shift+Z)"
          onClick={forward}
          disabled={!redo.length}
        >
          <Redo2 size={19} />
        </button>
        <button className="primary export" onClick={() => open('export')}>
          <Download size={17} />
          <span>Dışa Aktar</span>
          <ChevronDown size={15} />
        </button>
      </header>
      <main>
        {menu && (
          <button className="drawer-background" onClick={() => setMenu(false)} aria-label="Paneli kapat" />
        )}
        <aside>
          <div className="scroll">
            <div className="source">
              <div className="section-title">
                <h2>Parça Oluştur</h2>
                <div className="mobile" style={{ marginLeft: 'auto' }}>
                  <button
                    className="icon"
                    aria-label="Değişikliği geri al"
                    onClick={back}
                    disabled={!undo.length}
                  >
                    <Undo2 size={17} />
                  </button>
                  <button
                    className="icon"
                    aria-label="Değişikliği yinele"
                    onClick={forward}
                    disabled={!redo.length}
                  >
                    <Redo2 size={17} />
                  </button>
                </div>
                <button className="mobile icon" aria-label="Paneli kapat" onClick={() => setMenu(false)}>
                  <X size={19} />
                </button>
              </div>
              <Source
                key={name}
                {...{ p, patch, notify, source, setSource, image, setImage }}
                showModel={() => {
                  setMode(0)
                  setMenu(false)
                }}
              />
            </div>
            <Parameters {...{ p, patch, open }} />
          </div>
          <div className="sidebar-footer">
            <button className="dark report" onClick={() => open('report')}>
              <FileText size={18} />
              Üretim Raporu
              <ArrowRight size={17} />
            </button>
          </div>
        </aside>
        <div className="workspace">
          <Viewport {...{ p, name, mode, setMode, expanded, setExpanded }} />
          <Stats p={p} />
          <button className="mobile adjust dark" onClick={() => setMenu(true)}>
            <SlidersHorizontal size={17} />
            Parça ayarları
          </button>
          <button className="mobile report-mobile secondary" onClick={() => open('report')}>
            <FileText />
            Üretim raporu
          </button>
        </div>
      </main>
      {modal === 'projects' && <Projects {...{ project, files, save, load, close, notify }} />}
      {modal === 'rename' && (
        <Modal title="Proje adı" close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (newName.trim()) {
                if (files.some((f) => f.name === newName.trim() && f.name !== name)) return
                save(files.filter((f) => f.name !== name))
                setProject({ name: newName.trim(), p })
                setUndo([])
                setRedo([])
                close()
              }
            }}
          >
            <input
              className="plain"
              autoFocus
              aria-label="Proje adı"
              value={newName}
              maxLength={50}
              onChange={(e) => rename(e.target.value)}
            />
            {files.some((f) => f.name === newName.trim() && f.name !== name) && (
              <p className="caution">Bu isimde bir proje var.</p>
            )}
            <footer>
              <button type="button" className="secondary" onClick={close}>
                Vazgeç
              </button>
              <button className="primary" disabled={!newName.trim()}>
                Kaydet
              </button>
            </footer>
          </form>
        </Modal>
      )}
      {modal === 'reset' && (
        <Modal title="Parametreler sıfırlansın mı?" close={close}>
          <p>Ölçüler ve malzeme örnek sac tepsi değerlerine dönecek. Bu işlemi geri alabilirsiniz.</p>
          <footer>
            <button className="secondary" onClick={close}>
              Vazgeç
            </button>
            <button
              className="primary"
              onClick={() => {
                patch(defaults)
                close()
              }}
            >
              Sıfırla
            </button>
          </footer>
        </Modal>
      )}
      {modal === 'report' && <ReportDialog {...{ project, close, open, notify }} />}
      {modal === 'export' && <ExportDialog {...{ project, close, patch, notify }} />}
      {message && (
        <div role="status" className={'toast' + (message.error ? ' error' : '')}>
          {message.error ? <TriangleAlert /> : <Check />}
          {message.msg}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
