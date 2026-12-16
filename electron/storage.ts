import fs from 'node:fs'
import path from 'node:path'
import type { Clip, Settings } from '../shared/types'

export const DEFAULTS: Settings = {
  shortcut: 'Command+Shift+V',
  limit: 200,
  paused: false,
  openAtLogin: false,
}

/**
 * La app antes se llamaba Portapapeles: si hay historial de entonces, lo trae.
 * `clips.json` va último, así una mudanza cortada se retoma la próxima vez.
 */
export function adoptOldData(from: string, to: string): boolean {
  if (fs.existsSync(path.join(to, 'clips.json')) || !fs.existsSync(path.join(from, 'clips.json'))) return false
  fs.mkdirSync(to, { recursive: true, mode: 0o700 })
  for (const name of ['images', 'settings.json', 'clips.json']) {
    const old = path.join(from, name)
    if (fs.existsSync(old)) fs.renameSync(old, path.join(to, name))
  }
  return true
}

/** Todo queda en la Mac, en la carpeta de datos de la app y legible solo por el usuario. */
export class Storage {
  private images: string
  constructor(private dir: string) {
    this.images = path.join(dir, 'images')
    fs.mkdirSync(this.images, { recursive: true, mode: 0o700 })
  }

  private read<T>(name: string, fallback: T): T {
    const file = path.join(this.dir, name)
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8')) as T
    } catch (err) {
      // Si el archivo está roto lo guardamos aparte en vez de pisarlo.
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        try { fs.renameSync(file, `${file}.roto-${Date.now()}`) } catch { /* nada que rescatar */ }
      }
      return fallback
    }
  }

  private write(name: string, data: unknown) {
    const file = path.join(this.dir, name)
    fs.writeFileSync(`${file}.tmp`, JSON.stringify(data), { mode: 0o600 })
    fs.renameSync(`${file}.tmp`, file)
  }

  loadClips = () => this.read<Clip[]>('clips.json', [])
  saveClips = (clips: Clip[]) => this.write('clips.json', clips)
  loadSettings = (): Settings => ({ ...DEFAULTS, ...this.read<Partial<Settings>>('settings.json', {}) })
  saveSettings = (s: Settings) => this.write('settings.json', s)

  private imagePath = (id: string) => path.join(this.images, `${id}.png`)
  saveImage = (id: string, png: Buffer) => fs.writeFileSync(this.imagePath(id), png, { mode: 0o600 })
  loadImage(id: string): Buffer | null {
    try { return fs.readFileSync(this.imagePath(id)) } catch { return null }
  }
  dropImages(clips: Clip[]) {
    for (const c of clips) if (c.kind === 'image') fs.rmSync(this.imagePath(c.id), { force: true })
  }
}
