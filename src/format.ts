import type { ClipView, Kind } from '../shared/types'

export const KIND: Record<Kind, string> = { text: 'Texto', link: 'Link', color: 'Color', image: 'Imagen' }

const time = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
const day = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short' })

export function ago(ts: number, now = Date.now()): string {
  const min = Math.floor((now - ts) / 60_000)
  if (min < 1) return 'Recién'
  if (min < 60) return `Hace ${min} min`
  return new Date(ts).toDateString() === new Date(now).toDateString() ? time.format(ts) : day.format(ts)
}

export const fullDate = (ts: number) => `${day.format(ts)}, ${time.format(ts)}`

export function size(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  return kb < 1024 ? `${Math.round(kb)} KB` : `${(kb / 1024).toFixed(1).replace('.', ',')} MB`
}

export const title = (c: ClipView) =>
  c.kind === 'image' ? `Imagen ${c.width} × ${c.height}` : c.text.trim().replace(/\s+/g, ' ').slice(0, 160)
