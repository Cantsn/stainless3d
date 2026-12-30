import React, { useState } from 'react'
import { Modal, Field } from './Controls'
import { Download, Package, ChevronRight, TriangleAlert, LoaderCircle } from 'lucide-react'
import { formats, output, saveBytes } from './exports'
import { part, fmt, materials, edgeNames } from './part'

function useDownload(project) {
  const [busy, setBusy] = useState(''),
    [error, setError] = useState(''),
    [done, setDone] = useState('')
  async function download(type, withBends = true) {
    if (busy) return
    setBusy(type)
    setError('')
    setDone('')
    try {
      const bytes = await output(type, project, withBends)
      saveBytes(bytes, project.name, type)
      setDone(type.toUpperCase() + ' dosyası hazır. İndirme başlatıldı.')
    } catch (e) {
      setError(e.message || 'Dosya oluşturulamadı.')
    } finally {
      setBusy('')
    }
  }
  return {
    busy,
    download,
    feedback:
      error || done ? (
        <p role="status" className={error ? 'caution' : 'success'}>
          {error || done}
        </p>
      ) : null,
  }
}
export function ExportDialog({ project, close, patch }) {
  const { p } = project,
    g = part(p)
  const [bends, include] = useState(true),
    [draft, edit] = useState(p),
    [error, warn] = useState('')
  const { download, busy, feedback } = useDownload({ name: project.name, p: draft })
  const layout = part(draft)
  const update = (diff) => {
    const next = { ...draft, ...diff }
    if (diff.copies != null)
      next.columns = Math.min(
        diff.copies,
        diff.copies === 1 ? 1 : draft.copies === 1 ? Math.ceil(Math.sqrt(next.copies)) : draft.columns,
      )
    try {
      part(next)
      warn('')
      edit(next)
      patch(next)
    } catch (e) {
      warn(e.message)
    }
  }
  return (
    <Modal title="Dışa Aktar" sub={project.name + ' · Tüm ölçüler milimetre cinsindedir.'} close={close} wide>
      <fieldset disabled={!!busy}>
        <div className="batch">
          <h3>Düz çoğaltma</h3>
          <div className="fields">
            {[
              ['Adet', 'copies'],
              ['Sütun', 'columns'],
              ['Ara boşluk', 'gap'],
            ].map(([label, key], i) => (
              <Field
                key={key}
                field={key}
                label={label}
                unit={i === 2 ? 'mm' : ''}
                p={draft}
                patch={update}
              />
            ))}
          </div>
          {error && (
            <p className="caution" role="alert">
              {error}
            </p>
          )}
          <p className="assist">
            Yerleşim {fmt(layout.nw)} × {fmt(layout.nd)} mm · {layout.rows} sıra ·{' '}
            {fmt(layout.weight * draft.copies, 3)} kg
          </p>
        </div>
        {!!g.count && (
          <label className="check">
            <input type="checkbox" checked={bends} onChange={(e) => include(e.target.checked)} />
            Büküm çizgilerini ayrı katmana ekle (BEND_UP)
          </label>
        )}
        <div className="format-list">
          {formats.map(([format, label, desc]) => (
            <button key={format} onClick={() => download(format, bends)}>
              <span>{format.toUpperCase()}</span>
              <div>
                {label}
                <small>{desc}</small>
              </div>
              {busy === format ? <LoaderCircle className="spin" /> : <Download />}
            </button>
          ))}
        </div>
        {feedback}
        <button className="primary zip" onClick={() => download('zip', bends)}>
          {busy === 'zip' ? <LoaderCircle className="spin" /> : <Package />}Tümünü indir (.zip)
        </button>
      </fieldset>
      <p className="assist">
        CAM’de yalnızca CUT katmanını kesin.{' '}
        {import.meta.env.PROD
          ? 'Görsel ve ölçüler tarayıcınızda işlenir.'
          : 'DWG ve ZIP için sayısal parametreler uygulama sunucusunda işlenir. Görsel tarayıcıda kalır.'}
        {import.meta.env.PROD && (
          <a href={import.meta.env.BASE_URL + 'dwg/README.txt'} target="_blank" rel="noreferrer">
            {' '}
            LibreDWG 0.14 (GPLv3+) ve kaynak kodu
          </a>
        )}
      </p>
    </Modal>
  )
}

export function ReportDialog({ project, close, open }) {
  const { p, name } = project,
    g = part(p)
  const { download, busy, feedback } = useDownload(project)
  return (
    <Modal
      title="Üretim Raporu"
      sub={name + ' · ' + materials[p.material].name + ' · ' + fmt(p.t) + ' mm'}
      close={close}
      wide
    >
      <div className="report-data">
        {[
          ['Dış ölçüler', [g.w, g.d, g.h].map((n) => fmt(n)).join(' × ') + ' mm'],
          ['Düz açınım', fmt(g.fw) + ' × ' + fmt(g.fd) + ' mm'],
          ['Tek parça ağırlığı', fmt(g.weight, 4) + ' kg'],
          ['Kesim uzunluğu', fmt(g.perimeter) + ' mm'],
          ['Büküm payı', g.count ? fmt(g.ba, 3) + ' mm / büküm' : 'Yok'],
          ['Toplam', p.copies + ' adet · ' + fmt(g.weight * p.copies, 3) + ' kg'],
        ].map(([k, v]) => (
          <div key={k}>
            <span>{k}</span>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      {g.count > 0 && (
        <>
          <h3>Büküm tablosu</h3>
          <table>
            <thead>
              <tr>
                <th>Kenar</th>
                <th>Boy (mm)</th>
                <th>Eksen (mm)</th>
                <th>Açı</th>
              </tr>
            </thead>
            <tbody>
              {g.bends.map((b) => (
                <tr key={b.i}>
                  <td>{edgeNames[b.i]}</td>
                  <td>{fmt(b.length)}</td>
                  <td>{b.i % 2 ? 'X = ' + fmt(b.from[0]) : 'Y = ' + fmt(b.from[1])}</td>
                  <td>{fmt(p.angle)}°</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="assist">
            Tüm bükümler yukarı yönlüdür. Merkezler tek açınımın sol alt sınırından ölçülür. İç yarıçap{' '}
            {fmt(p.radius)} mm, K faktörü {fmt(p.k, 3)}, uç pahı {fmt(g.c)} mm.
          </p>
        </>
      )}
      <h3>Üretim adımları</h3>
      <ol>
        <li>Malzemeyi ve dış ölçüleri doğrulayın.</li>
        <li>DXF veya DWG dosyasındaki CUT katmanını 1:1 ölçekte kesin.</li>
        <li>Çapakları temizleyin.{g.count ? ' Numune bükümü ile takım ayarlarını doğrulayın.' : ''}</li>
        <li>İlk parçayı ölçüp toleransları kontrol edin.</li>
      </ol>
      <div className="notice">
        <TriangleAlert size={18} />
        Bu ön tasarımı seri üretimden önce atölyede doğrulayın. Kesim payı ve geri esneme telafisi dahil
        değildir.
      </div>
      {feedback}
      <footer>
        <button className="secondary" onClick={() => open('export')}>
          Tüm dosyalar
          <ChevronRight />
        </button>
        <button className="primary" disabled={!!busy} onClick={() => download('pdf')}>
          {busy ? <LoaderCircle className="spin" /> : <Download />}PDF indir
        </button>
      </footer>
    </Modal>
  )
}
