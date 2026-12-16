import { useEffect, useState } from 'react'
import type { ClipView, UseMode } from '../shared/types'
import { fullDate, KIND, size } from './format'

export function Preview({ clip, canPaste, onUse }: {
  clip: ClipView
  canPaste: boolean
  onUse: (mode: UseMode) => void
}) {
  const facts: [string, string][] = [
    ['Copiado', fullDate(clip.copiedAt)],
    ['Desde', clip.source ?? '—'],
    clip.kind === 'image'
      ? ['Medida', `${clip.width} × ${clip.height}`]
      : ['Largo', `${clip.chars.toLocaleString('es-AR')} car.`],
    ['Peso', size(clip.bytes)],
  ]
  return (
    <section className="preview">
      <div className="ticket">
        <div className="ticket-head">
          <h2>{KIND[clip.kind]}</h2>
          {clip.pinned && <span className="tag tag-yellow">Fijado</span>}
        </div>
        <Content clip={clip} />
        <dl>
          {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd title={v}>{v}</dd></div>)}
        </dl>
      </div>
      <div className="actions" onMouseDown={(e) => e.preventDefault()}>
        <button className="pill pill-lime" onClick={() => onUse('paste')}>{canPaste ? 'Pegar' : 'Copiar'}</button>
        {clip.kind === 'link' && (
          <button className="pill pill-green" onClick={() => void window.patio.openLink(clip.id)}>Abrir ↗</button>
        )}
        {clip.hasFormat && (
          <button className="pill pill-green" onClick={() => onUse('plain')}>Sin formato</button>
        )}
        <button className="pill" onClick={() => void window.patio.togglePin(clip.id)}>
          {clip.pinned ? 'Soltar' : 'Fijar'}
        </button>
        <button className="pill" onClick={() => void window.patio.remove(clip.id)}>Borrar</button>
      </div>
    </section>
  )
}

function Content({ clip }: { clip: ClipView }) {
  const [image, setImage] = useState(clip.thumb)
  useEffect(() => {
    if (clip.kind !== 'image') return
    let alive = true
    void window.patio.image(clip.id).then((src) => { if (alive && src) setImage(src) })
    return () => { alive = false }
  }, [clip.id, clip.kind])

  if (clip.kind === 'image') {
    return <div className="content content-image"><div className="stamp"><img src={image} alt="Imagen copiada" /></div></div>
  }
  if (clip.kind === 'color') {
    return (
      <div className="content content-color">
        <i style={{ background: clip.text.trim() }} />
        <p>{clip.text.trim()}</p>
      </div>
    )
  }
  return (
    <div className="content content-text" tabIndex={0}>
      {clip.text}
      {clip.truncated && <small>[ Sigue. Se pega completo ]</small>}
    </div>
  )
}
