export type Kind = 'text' | 'link' | 'color' | 'image'
export type Filter = 'all' | Kind | 'pinned'

/** Lo que se guarda en disco. */
export interface Clip {
  id: string
  kind: Kind
  /** Texto completo. En imágenes queda vacío. */
  text: string
  html?: string
  /** Miniatura como data URL (solo imágenes). */
  thumb?: string
  width?: number
  height?: number
  bytes: number
  /** App desde donde se copió, si se pudo saber. */
  source?: string
  copiedAt: number
  pinned: boolean
}

/** Lo que viaja a la interfaz: el texto va recortado. */
export interface ClipView extends Omit<Clip, 'html'> {
  chars: number
  truncated: boolean
  hasFormat: boolean
}

export interface Settings {
  shortcut: string
  limit: number
  paused: boolean
  openAtLogin: boolean
}

export interface AppState {
  settings: Settings
  /** macOS le dio permiso de Accesibilidad, así que podemos pegar solos. */
  canPaste: boolean
  /** El atajo elegido está activo (false si otra app ya lo usa). */
  shortcutOk: boolean
  version: string
}

export interface QueryResult {
  clips: ClipView[]
  counts: Record<Filter, number>
}

export type UseMode = 'paste' | 'plain' | 'copy'

export interface CopionApi {
  query: (q: string, filter: Filter) => Promise<QueryResult>
  image: (id: string) => Promise<string | null>
  /** Devuelve 'pasted' o 'copied', según lo que se pudo hacer. */
  use: (id: string, mode: UseMode) => Promise<'pasted' | 'copied' | 'missing'>
  togglePin: (id: string) => Promise<void>
  remove: (id: string) => Promise<void>
  clear: () => Promise<void>
  openLink: (id: string) => Promise<void>
  openPatio: () => Promise<void>
  hide: () => Promise<void>
  state: () => Promise<AppState>
  updateSettings: (patch: Partial<Settings>) => Promise<AppState>
  askPermission: () => Promise<void>
  onChange: (cb: () => void) => () => void
  onShow: (cb: () => void) => () => void
  onSettings: (cb: () => void) => () => void
}

export const SHORTCUTS = [
  { value: 'Command+Shift+V', label: '⇧⌘V' },
  { value: 'Control+Command+V', label: '⌃⌘V' },
  { value: 'Alt+Space', label: '⌥ Espacio' },
  { value: 'Alt+V', label: '⌥V' },
] as const

export const LIMITS = [100, 200, 500] as const
