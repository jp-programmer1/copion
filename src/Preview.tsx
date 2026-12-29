import { useEffect, useState } from 'react'
import { ArrowUpRight, ClipboardPaste, Copy, Pin, PinOff, RemoveFormatting, Trash2 } from 'lucide-react'
import type { ClipView, UseMode } from '../shared/types'
import { fullDate, KIND, size } from './format'
import { KIND_ICON } from './Kind'
import { Badge, Button, IconButton } from './patio-ui/react/base'

export function Preview({ clip, canPaste, onUse }: {
  clip: ClipView
  canPaste: boolean
  onUse: (mode: UseMode) => void
}) {
  const Icon = KIND_ICON[clip.kind]
  const facts: [string, string][] = [
    ['Copiado', fullDate(clip.copiedAt)],
    ['Desde', clip.source ?? '—'],
    clip.kind === 'image'
      ? ['Medida', `${clip.width} × ${clip.height}`]
      : ['Largo', `${clip.chars.toLocaleString('es-AR')} caracteres`],
    ['Peso', size(clip.bytes)],
  ]
  return (
    <section className="preview" aria-label="Vista previa">
      <div className="preview-head">
        <Icon aria-hidden />
        <h2 className="pui-title pui-title--sm">{KIND[clip.kind]}</h2>
        {clip.pinned && <Badge tone="ok" small><Pin aria-hidden />Fijado</Badge>}
      </div>
      <Content clip={clip} />
      <dl className="pui-dl pui-dl--plain facts">
        {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="pui-truncate" title={v}>{v}</dd></div>)}
      </dl>
      <div className="actions" onMouseDown={(e) => e.preventDefault()}>
        {(clip.kind === 'link' || clip.hasFormat) && (
          <div className="actions-row">
            {clip.kind === 'link' && (
              <Button onClick={() => void window.patio.openLink(clip.id)} title="Abrir link (⌘O)"><ArrowUpRight aria-hidden />Abrir</Button>
            )}
            {clip.hasFormat && (
              <Button onClick={() => onUse('plain')} title="Sin formato (⇧ Enter)"><RemoveFormatting aria-hidden />Sin formato</Button>
            )}
          </div>
        )}
        <div className="actions-row">
          <Button variant="primary" onClick={() => onUse('paste')}>
            {canPaste ? <ClipboardPaste aria-hidden /> : <Copy aria-hidden />}{canPaste ? 'Pegar' : 'Copiar'}
          </Button>
          <IconButton
            label={clip.pinned ? 'Soltar' : 'Fijar'}
            title={clip.pinned ? 'Soltar (⌘P)' : 'Fijar (⌘P)'}
            variant="neutral"
            onClick={() => void window.patio.togglePin(clip.id)}
          >
            {clip.pinned ? <PinOff aria-hidden /> : <Pin aria-hidden />}
          </IconButton>
          <IconButton
            label="Borrar"
            title="Borrar (⌘D)"
            variant="neutral"
            className="danger"
            onClick={() => void window.patio.remove(clip.id)}
          >
            <Trash2 aria-hidden />
          </IconButton>
        </div>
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
    return <div className="content content-image"><img src={image} alt="Imagen copiada" /></div>
  }
  if (clip.kind === 'color') {
    return (
      <div className="content content-color">
        <i style={{ '--color': clip.text.trim() } as React.CSSProperties} />
        <p>{clip.text.trim()}</p>
      </div>
    )
  }
  return (
    <div className="content content-text" tabIndex={0}>
      {clip.text}
      {clip.truncated && <small>Sigue. Se pega completo.</small>}
    </div>
  )
}
