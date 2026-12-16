import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppState, ClipView, Filter, QueryResult, UseMode } from '../shared/types'
import { ago, title } from './format'
import { Preview } from './Preview'
import { SettingsDialog } from './SettingsDialog'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Todo' },
  { id: 'text', label: 'Texto' },
  { id: 'link', label: 'Links' },
  { id: 'image', label: 'Imágenes' },
  { id: 'color', label: 'Colores' },
  { id: 'pinned', label: 'Fijados' },
]

export function App() {
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [result, setResult] = useState<QueryResult | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [state, setState] = useState<AppState | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [toast, setToast] = useState('')
  const search = useRef<HTMLInputElement>(null)
  const request = useRef(0)
  const lastIndex = useRef(0)

  const clips = result?.clips ?? []
  // Si el clip elegido ya no está (se borró), queda elegido el que ocupó su lugar.
  const found = clips.findIndex((c) => c.id === selectedId)
  const index = found >= 0 ? found : Math.min(lastIndex.current, Math.max(0, clips.length - 1))
  const current: ClipView | undefined = clips[index]
  useEffect(() => { lastIndex.current = index }, [index])

  const load = useCallback(async () => {
    const n = ++request.current
    const next = await window.patio.query(q, filter)
    if (n === request.current) setResult(next) // Descarta respuestas viejas.
  }, [q, filter])

  useEffect(() => {
    void load()
    return window.patio.onChange(() => void load())
  }, [load])

  const reset = useCallback(() => {
    lastIndex.current = 0
    setSelectedId(null)
  }, [])

  useEffect(() => {
    const refresh = () => void window.patio.state().then(setState)
    refresh()
    const offShow = window.patio.onShow(() => {
      setQ(''); setFilter('all'); setSettingsOpen(false); setToast(''); reset(); refresh()
      search.current?.focus()
    })
    const offSettings = window.patio.onSettings(() => setSettingsOpen(true))
    window.addEventListener('focus', refresh)
    return () => { offShow(); offSettings(); window.removeEventListener('focus', refresh) }
  }, [reset])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 1600)
    return () => clearTimeout(t)
  }, [toast])

  const pick = useCallback(async (clip: ClipView | undefined, mode: UseMode) => {
    if (!clip) return
    try {
      const done = await window.patio.use(clip.id, mode)
      if (done === 'copied') {
        reset()
        setToast(mode === 'copy' ? 'Copiado.' : 'Copiado. Pegalo con ⌘V.')
      }
    } catch {
      setToast('No se pudo copiar.')
    }
  }, [reset])

  const move = (to: number) => {
    if (clips.length) setSelectedId(clips[Math.max(0, Math.min(clips.length - 1, to))].id)
  }
  const changeFilter = (f: Filter) => { setFilter(f); reset(); search.current?.focus() }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing) return
      const cmd = e.metaKey || e.ctrlKey
      if (cmd && e.key === ',') { e.preventDefault(); setSettingsOpen((o) => !o); return }
      if (settingsOpen) {
        if (e.key === 'Escape') { setSettingsOpen(false); search.current?.focus() }
        return
      }
      const el = search.current
      const hasSelection = !!el && el.selectionStart !== el.selectionEnd
      const onButton = e.target instanceof HTMLButtonElement
      const act = (fn: () => unknown) => { e.preventDefault(); void fn() }

      if (e.key === 'ArrowDown') act(() => move(index + 1))
      else if (e.key === 'ArrowUp') act(() => move(index - 1))
      else if (e.key === 'PageDown') act(() => move(index + 8))
      else if (e.key === 'PageUp') act(() => move(index - 8))
      else if (e.key === 'Enter' && !onButton) act(() => pick(current, e.shiftKey ? 'plain' : 'paste'))
      else if (e.key === 'Escape') act(() => (q ? (setQ(''), reset()) : window.patio.hide()))
      else if (cmd && /^[1-9]$/.test(e.key)) act(() => pick(clips[Number(e.key) - 1], 'paste'))
      else if (cmd && (e.key === '[' || e.key === ']')) act(() => {
        const i = FILTERS.findIndex((f) => f.id === filter) + (e.key === ']' ? 1 : -1)
        changeFilter(FILTERS[(i + FILTERS.length) % FILTERS.length].id)
      })
      else if (cmd && e.key === 'c' && !hasSelection) act(() => pick(current, 'copy'))
      else if (cmd && e.key === 'p') act(() => current && window.patio.togglePin(current.id))
      else if (cmd && e.key === 'o') act(() => current && window.patio.openLink(current.id))
      else if (cmd && e.key === 'd') act(() => current && window.patio.remove(current.id))
      // Escribir siempre busca, aunque el foco haya quedado en otro lado.
      else if (!cmd && !e.altKey && /^\S$/u.test(e.key)) el?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="app">
      <header className="bar">
        <div className="brand"><span>Patio</span><b>Copión</b></div>
        <input
          ref={search}
          className="search"
          autoFocus
          spellCheck={false}
          value={q}
          onChange={(e) => { setQ(e.target.value); reset() }}
          placeholder="Buscá en lo que copiaste"
          aria-label="Buscar"
        />
        {state?.settings.paused && <span className="tag tag-orange">En pausa</span>}
        <button className="bar-button" onClick={() => setSettingsOpen(true)} title="Ajustes (⌘,)">Ajustes</button>
      </header>

      <nav className="side" aria-label="Filtros">
        {FILTERS.map((f, i) => (
          <button key={f.id} aria-pressed={filter === f.id} onClick={() => changeFilter(f.id)}>
            <small>0{i + 1}</small>
            <span>{f.label}</span>
            <small>{result?.counts[f.id] ?? ''}</small>
          </button>
        ))}
        <button className="patio-link" onClick={() => void window.patio.openPatio()}>
          Parte de<b>Patio Apps ↗</b>
        </button>
      </nav>

      <List clips={clips} index={index} onSelect={setSelectedId} onUse={(c) => pick(c, 'paste')} />

      {current ? (
        <Preview
          key={current.id}
          clip={current}
          canPaste={state?.canPaste ?? false}
          onUse={(mode) => pick(current, mode)}
        />
      ) : (
        result && <Empty filtered={q !== '' || filter !== 'all'} />
      )}

      <footer className="keys">
        <span><kbd>↩</kbd> {state?.canPaste ? 'Pegar' : 'Copiar'}</span>
        <span><kbd>⇧↩</kbd> Sin formato</span>
        <span><kbd>⌘1–9</kbd> Rápido</span>
        <span><kbd>⌘P</kbd> Fijar</span>
        <span><kbd>⌘D</kbd> Borrar</span>
        <span><kbd>⌘[ ]</kbd> Filtro</span>
        <span><kbd>Esc</kbd> Cerrar</span>
      </footer>

      {settingsOpen && state && (
        <SettingsDialog
          state={state}
          onState={setState}
          onToast={setToast}
          onClose={() => { setSettingsOpen(false); search.current?.focus() }}
        />
      )}
      <div className="toast-zone" role="status">{toast && <div className="toast">{toast}</div>}</div>
    </div>
  )
}

function List({ clips, index, onSelect, onUse }: {
  clips: ClipView[]
  index: number
  onSelect: (id: string) => void
  onUse: (c: ClipView) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const id = clips[index]?.id
  useEffect(() => {
    box.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }, [id])

  return (
    <div className="list" role="listbox" aria-label="Historial" ref={box}>
      {clips.map((c, i) => (
        <div
          key={c.id}
          role="option"
          aria-selected={i === index}
          className="row"
          onMouseDown={(e) => e.preventDefault()} // El foco se queda en el buscador.
          onClick={() => onSelect(c.id)}
          onDoubleClick={() => onUse(c)}
        >
          <Glyph clip={c} />
          <span className="row-title">{title(c)}</span>
          {c.pinned && <i className="pin" title="Fijado" />}
          <small>{i < 9 ? `⌘${i + 1}` : ago(c.copiedAt)}</small>
        </div>
      ))}
    </div>
  )
}

function Glyph({ clip }: { clip: ClipView }) {
  if (clip.kind === 'image') return <img className="glyph" src={clip.thumb} alt="" />
  if (clip.kind === 'color') return <i className="glyph" style={{ background: clip.text.trim() }} />
  return <i className="glyph glyph-text">{clip.kind === 'link' ? '↗' : 'T'}</i>
}

function Empty({ filtered }: { filtered: boolean }) {
  return (
    <section className="empty">
      {filtered ? (
        <>
          <h1>Nada por (acá).</h1>
          <p>Probá con otra palabra o cambiá de filtro.</p>
        </>
      ) : (
        <>
          <span className="tag">Patio limpio</span>
          <h1>Copiá algo & aparece (acá).</h1>
          <p>Textos, links, colores e imágenes. Todo queda en tu Mac.</p>
        </>
      )}
    </section>
  )
}
