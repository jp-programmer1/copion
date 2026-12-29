import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight, ClipboardList, CornerDownLeft, Layers, Pause, Pin, Search, SearchX, Settings, X, type LucideIcon,
} from 'lucide-react'
import type { AppState, ClipView, Filter, QueryResult, UseMode } from '../shared/types'
import { ago, title } from './format'
import { KIND_ICON } from './Kind'
import { Mark } from './Mark'
import { AppIcon } from './patio-ui/react/app-icon'
import { Badge, Button, Empty, IconButton } from './patio-ui/react/base'
import { dismissToast, toast, Toaster } from './patio-ui/react/overlays'
import { Preview } from './Preview'
import { SettingsDialog } from './SettingsDialog'

const FILTERS: { id: Filter; label: string; Icon: LucideIcon }[] = [
  { id: 'all', label: 'Todo', Icon: Layers },
  { id: 'text', label: 'Texto', Icon: KIND_ICON.text },
  { id: 'link', label: 'Links', Icon: KIND_ICON.link },
  { id: 'image', label: 'Imágenes', Icon: KIND_ICON.image },
  { id: 'color', label: 'Colores', Icon: KIND_ICON.color },
  { id: 'pinned', label: 'Fijados', Icon: Pin },
]

export function App() {
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [result, setResult] = useState<QueryResult | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [state, setState] = useState<AppState | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const search = useRef<HTMLInputElement>(null)
  const request = useRef(0)
  const lastIndex = useRef(0)
  const lastToast = useRef(0)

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
      setQ(''); setFilter('all'); setSettingsOpen(false); dismissToast(lastToast.current); reset(); refresh()
      search.current?.focus()
    })
    const offSettings = window.patio.onSettings(() => setSettingsOpen(true))
    window.addEventListener('focus', refresh)
    return () => { offShow(); offSettings(); window.removeEventListener('focus', refresh) }
  }, [reset])

  // Al cerrar los ajustes, el foco vuelve al buscador.
  useEffect(() => { if (!settingsOpen) search.current?.focus() }, [settingsOpen])

  const say = useCallback((text: string, tone: 'ok' | 'danger' = 'ok') => {
    dismissToast(lastToast.current)
    lastToast.current = toast(text, { tone, ms: 1800 })
  }, [])

  const pick = useCallback(async (clip: ClipView | undefined, mode: UseMode) => {
    if (!clip) return
    try {
      const done = await window.patio.use(clip.id, mode)
      if (done === 'copied') {
        reset()
        say(mode === 'copy' ? 'Copiado' : 'Copiado. Pegalo con ⌘V')
      }
    } catch {
      say('No se pudo copiar', 'danger')
    }
  }, [reset, say])

  const move = (to: number) => {
    if (clips.length) setSelectedId(clips[Math.max(0, Math.min(clips.length - 1, to))].id)
  }
  const changeFilter = (f: Filter) => { setFilter(f); reset(); search.current?.focus() }
  const clearSearch = () => { setQ(''); reset(); search.current?.focus() }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing) return
      const cmd = e.metaKey || e.ctrlKey
      if (cmd && e.key === ',') { e.preventDefault(); setSettingsOpen((o) => !o); return }
      if (settingsOpen) {
        if (e.key === 'Escape') setSettingsOpen(false)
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
      <aside className="side">
        <div className="pui-brand"><Mark />Copión</div>
        <nav className="pui-nav" aria-label="Filtros">
          {FILTERS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className="pui-navitem pui-navitem--sm"
              aria-current={filter === id || undefined}
              onClick={() => changeFilter(id)}
            >
              <Icon aria-hidden />
              <span className="pui-navitem__label">{label}</span>
              <span className="pui-navitem__end">{result?.counts[id] ?? ''}</span>
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <button type="button" className="pui-navitem pui-navitem--sm" onClick={() => setSettingsOpen(true)} title="Ajustes (⌘,)">
            <Settings aria-hidden />
            <span className="pui-navitem__label">Ajustes</span>
            <kbd className="pui-kbd">⌘,</kbd>
          </button>
          <button type="button" className="pui-account" onClick={() => void window.patio.openPatio()}>
            <AppIcon app="patio" size="sm" />
            <span className="pui-account__body">
              <span className="pui-account__sub">Parte de</span>
              <span className="pui-account__name">Patio Apps</span>
            </span>
            <ArrowUpRight aria-hidden />
          </button>
        </div>
      </aside>

      <header className="bar">
        <div className="pui-search">
          <Search aria-hidden />
          <input
            ref={search}
            className="pui-input pui-input--sm"
            autoFocus
            spellCheck={false}
            value={q}
            onChange={(e) => { setQ(e.target.value); reset() }}
            placeholder="Buscá en lo que copiaste"
            aria-label="Buscar"
            aria-controls="historial"
            aria-activedescendant={current && `clip-${current.id}`}
          />
          {q && (
            <span className="pui-search__end">
              <IconButton label="Borrar la búsqueda" size="sm" onClick={clearSearch}><X aria-hidden /></IconButton>
            </span>
          )}
        </div>
        {state?.settings.paused && <Badge tone="warn"><Pause aria-hidden />En pausa</Badge>}
      </header>

      {current ? (
        <>
          <List clips={clips} index={index} onSelect={setSelectedId} onUse={(c) => pick(c, 'paste')} />
          <Preview
            key={current.id}
            clip={current}
            canPaste={state?.canPaste ?? false}
            onUse={(mode) => pick(current, mode)}
          />
        </>
      ) : (
        result && (
          <main className="nothing">
            {q !== '' || filter !== 'all' ? (
              <Empty
                icon={<SearchX />}
                title="Nada por acá"
                actions={<Button variant="outline" onClick={() => { setQ(''); changeFilter('all') }}>Ver todo</Button>}
              >
                Probá con otra palabra o cambiá de filtro.
              </Empty>
            ) : (
              <Empty icon={<ClipboardList />} title="Copiá algo y aparece acá">
                Textos, links, colores e imágenes. Todo queda en tu Mac.
              </Empty>
            )}
          </main>
        )
      )}

      <footer className="keys">
        <span><kbd className="pui-kbd"><CornerDownLeft aria-label="Enter" /></kbd>{state?.canPaste ? 'Pegar' : 'Copiar'}</span>
        <span><kbd className="pui-kbd">⇧<CornerDownLeft aria-label="Enter" /></kbd>Sin formato</span>
        <span><kbd className="pui-kbd">⌘1–9</kbd>Rápido</span>
        <span><kbd className="pui-kbd">⌘P</kbd>Fijar</span>
        <span><kbd className="pui-kbd">⌘D</kbd>Borrar</span>
        <span><kbd className="pui-kbd">⌘[ ]</kbd>Filtro</span>
        <span><kbd className="pui-kbd">Esc</kbd>Cerrar</span>
      </footer>

      {settingsOpen && state && (
        <SettingsDialog state={state} onState={setState} onToast={say} onClose={() => setSettingsOpen(false)} />
      )}
      <Toaster />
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
    <div className="list" id="historial" role="listbox" aria-label="Historial" ref={box}>
      {clips.map((c, i) => (
        <div
          key={c.id}
          id={`clip-${c.id}`}
          role="option"
          aria-selected={i === index}
          className="pui-row pui-row--link clip"
          onMouseDown={(e) => e.preventDefault()} // El foco se queda en el buscador.
          onClick={() => onSelect(c.id)}
          onDoubleClick={() => onUse(c)}
        >
          <Glyph clip={c} />
          <span className="pui-row__body">
            <span className="clip-title">{title(c)}</span>
            <span className="clip-sub">{[c.source, ago(c.copiedAt)].filter(Boolean).join(' · ')}</span>
          </span>
          <span className="pui-row__trail">
            {c.pinned && <Pin className="clip-pin" aria-label="Fijado" />}
            {i < 9 && <kbd className="pui-kbd">⌘{i + 1}</kbd>}
          </span>
        </div>
      ))}
    </div>
  )
}

function Glyph({ clip }: { clip: ClipView }) {
  if (clip.kind === 'image') return <img className="glyph" src={clip.thumb} alt="" />
  if (clip.kind === 'color') return <i className="glyph glyph-color" style={{ '--color': clip.text.trim() } as React.CSSProperties} />
  const Icon = KIND_ICON[clip.kind]
  return <i className="glyph" data-tint={clip.kind === 'link' ? 2 : undefined}><Icon aria-hidden /></i>
}
