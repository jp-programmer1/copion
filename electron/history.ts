import { randomUUID } from 'node:crypto'
import type { Clip, ClipView, Filter, Kind, QueryResult } from '../shared/types'

const PREVIEW_CHARS = 5000

const COLOR =
  /^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(rgba?|hsla?|oklch|oklab|lab|lch)\([\d\s.,%/a-z+-]{3,60}\))$/i

export function classify(text: string): Kind {
  const t = text.trim()
  if (COLOR.test(t)) return 'color'
  if (/^https?:\/\/\S+$/i.test(t) && URL.canParse(t)) return 'link'
  return 'text'
}

/** Sin mayúsculas ni tildes, para que "cancion" encuentre "Canción". */
export const fold = (s: string) =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export function toView({ html, ...clip }: Clip): ClipView {
  return {
    ...clip,
    text: clip.text.slice(0, PREVIEW_CHARS),
    chars: clip.text.length,
    truncated: clip.text.length > PREVIEW_CHARS,
    hasFormat: Boolean(html),
  }
}

type NewClip = Omit<Clip, 'id' | 'copiedAt' | 'pinned'> & { id?: string }

/** Historial en memoria, ordenado del más nuevo al más viejo. No toca el disco. */
export class History {
  constructor(
    public clips: Clip[] = [],
    public limit = 200,
  ) {}

  /** Agrega un clip; si ese texto ya estaba, lo sube. Devuelve los que se cayeron. */
  add(input: NewClip, now = Date.now()): Clip[] {
    const i =
      input.kind === 'image'
        ? this.clips.findIndex((c) => c.id === input.id)
        : this.clips.findIndex((c) => c.kind !== 'image' && c.text === input.text)
    const prev = i >= 0 ? this.clips.splice(i, 1)[0] : undefined
    this.clips.unshift({
      ...input,
      id: prev?.id ?? input.id ?? randomUUID(),
      source: input.source ?? prev?.source,
      html: input.html ?? prev?.html,
      pinned: prev?.pinned ?? false,
      copiedAt: now,
    })
    return this.trim()
  }

  /** Los fijados no cuentan para el límite y nunca se borran solos. */
  trim(): Clip[] {
    let loose = 0
    const dropped: Clip[] = []
    this.clips = this.clips.filter((c) => {
      if (c.pinned || ++loose <= this.limit) return true
      dropped.push(c)
      return false
    })
    return dropped
  }

  get = (id: string) => this.clips.find((c) => c.id === id)

  remove(id: string): Clip[] {
    const gone = this.clips.filter((c) => c.id === id)
    this.clips = this.clips.filter((c) => c.id !== id)
    return gone
  }

  clear(): Clip[] {
    const gone = this.clips.filter((c) => !c.pinned)
    this.clips = this.clips.filter((c) => c.pinned)
    return gone
  }

  query(q: string, filter: Filter): QueryResult {
    const words = fold(q).split(/\s+/).filter(Boolean)
    const found = this.clips.filter((c) => {
      if (!words.length) return true
      const hay = fold(`${c.text} ${c.source ?? ''} ${c.kind === 'image' ? 'imagen' : ''}`)
      return words.every((w) => hay.includes(w))
    })
    const counts: QueryResult['counts'] = {
      all: found.length, text: 0, link: 0, color: 0, image: 0, pinned: 0,
    }
    for (const c of found) {
      counts[c.kind]++
      if (c.pinned) counts.pinned++
    }
    const clips = found.filter((c) =>
      filter === 'all' ? true : filter === 'pinned' ? c.pinned : c.kind === filter,
    )
    return { clips: clips.map(toView), counts }
  }
}
