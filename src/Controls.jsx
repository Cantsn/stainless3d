import React, { useRef, useState, useEffect } from 'react'
import { X, ChevronUp, ChevronDown } from 'lucide-react'
import { fmt, limits } from './part.js'

export function Modal({ title, close, children, wide = false, sub }) {
  const ref = useRef()
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      className={wide ? 'wide' : ''}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-body">
        <header>
          <div>
            <h2>{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          <button aria-label="Kapat" className="icon" onClick={close}>
            <X size={19} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function Field({ label, field, p, patch, unit = 'mm', disabled = false }) {
  const val = disabled && field === 'height' ? p.t : p[field]
  const [draft, setDraft] = useState(null)
  const step = field === 'k' ? 0.01 : field === 't' || field === 'radius' ? 0.1 : 1
  const [min, max] = limits[field]
  const save = (n) => {
    if (Number.isFinite(n) && n !== p[field]) patch({ [field]: n })
    setDraft(null)
  }
  const bump = (by) => save(Math.round((val + by * step) * 1000) / 1000)
  return (
    <label className={'field' + (disabled ? ' disabled' : '')}>
      <span>{label}</span>
      <div className="input-wrap">
        <input
          aria-label={label}
          type="text"
          inputMode="decimal"
          disabled={disabled}
          value={draft ?? fmt(val, 3)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            if (/^\d*([.,]\d{0,3})?$/.test(e.target.value)) setDraft(e.target.value)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') setDraft(null)
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              bump(e.key === 'ArrowUp' ? 1 : -1)
            }
          }}
          onBlur={() => save(draft != null && draft !== '' ? Number(draft.replace(',', '.')) : val)}
          title={fmt(min) + ' – ' + fmt(max) + ' ' + unit}
        />
        <span>{unit}</span>
        <div className="steppers">
          {[1, -1].map((i) => (
            <button
              type="button"
              key={i}
              aria-label={label + (i > 0 ? ' artır' : ' azalt')}
              tabIndex="-1"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => bump(i)}
            >
              {i > 0 ? <ChevronUp /> : <ChevronDown />}
            </button>
          ))}
        </div>
      </div>
    </label>
  )
}
