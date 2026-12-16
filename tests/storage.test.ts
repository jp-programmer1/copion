import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { adoptOldData, Storage } from '../electron/storage'

let from: string
let to: string
beforeEach(() => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'copion-'))
  from = path.join(dir, 'Portapapeles')
  to = path.join(dir, 'Copion')
})
const clip = (id: string) => ({ id, kind: 'image' as const, text: '', bytes: 1, copiedAt: 1, pinned: true })

describe('adoptOldData', () => {
  it('trae clips, imágenes y ajustes', () => {
    const old = new Storage(from)
    old.saveClips([clip('a')])
    old.saveImage('a', Buffer.from('png'))
    old.saveSettings({ ...old.loadSettings(), limit: 500 })
    expect(adoptOldData(from, to)).toBe(true)
    const now = new Storage(to)
    expect(now.loadClips()[0].id).toBe('a')
    expect(now.loadImage('a')?.toString()).toBe('png')
    expect(now.loadSettings().limit).toBe(500)
  })
  it('no pisa un historial que ya existe', () => {
    new Storage(from).saveClips([clip('viejo')])
    new Storage(to).saveClips([clip('nuevo')])
    expect(adoptOldData(from, to)).toBe(false)
    expect(new Storage(to).loadClips()[0].id).toBe('nuevo')
  })
  it('no hace nada si no había historial', () => expect(adoptOldData(from, to)).toBe(false))
})
