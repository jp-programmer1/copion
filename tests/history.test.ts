import { describe, expect, it } from 'vitest'
import { classify, History } from '../electron/history'

const text = (t: string, extra = {}) => ({ kind: classify(t), text: t, bytes: t.length, ...extra })

describe('classify', () => {
  it.each([
    ['#68F12B', 'color'], ['#fff', 'color'], ['rgb(15, 21, 19)', 'color'],
    ['oklch(0.8 0.2 140)', 'color'], ['#12345', 'text'], ['#hola', 'text'],
    ['https://patioapps.com', 'link'], [' https://a.com/x?y=1\n', 'link'],
    ['mirá https://a.com', 'text'], ['javascript:alert(1)', 'text'], ['hola', 'text'],
  ])('%s → %s', (t, kind) => expect(classify(t)).toBe(kind))
})

describe('History', () => {
  it('pone lo nuevo arriba y no duplica', () => {
    const h = new History()
    h.add(text('a'), 1); h.add(text('b'), 2); h.add(text('a'), 3)
    expect(h.clips.map((c) => c.text)).toEqual(['a', 'b'])
    expect(h.clips[0].copiedAt).toBe(3)
  })
  it('mantiene el fijado al volver a copiar', () => {
    const h = new History()
    h.add(text('a')); h.clips[0].pinned = true; h.add(text('b')); h.add(text('a'))
    expect(h.clips[0]).toMatchObject({ text: 'a', pinned: true })
  })
  it('respeta el límite sin tocar los fijados y avisa qué sacó', () => {
    const h = new History([], 2)
    h.add(text('fijo')); h.clips[0].pinned = true
    h.add(text('a')); h.add(text('b'))
    expect(h.add(text('c')).map((c) => c.text)).toEqual(['a'])
    expect(h.clips.map((c) => c.text)).toEqual(['c', 'b', 'fijo'])
  })
  it('vaciar deja los fijados', () => {
    const h = new History()
    h.add(text('a')); h.clips[0].pinned = true; h.add(text('b')); h.clear()
    expect(h.clips.map((c) => c.text)).toEqual(['a'])
  })
  it('busca sin tildes, por varias palabras y por app de origen', () => {
    const h = new History()
    h.add(text('La Canción del patio', { source: 'Notas' })); h.add(text('otra cosa'))
    expect(h.query('patio cancion', 'all').clips).toHaveLength(1)
    expect(h.query('notas', 'all').clips).toHaveLength(1)
    expect(h.query('zzz', 'all').clips).toHaveLength(0)
  })
  it('busca en el texto completo aunque a la vista vaya recortado', () => {
    const h = new History()
    h.add(text('x'.repeat(8000) + ' final'))
    const [c] = h.query('final', 'all').clips
    expect(c).toMatchObject({ truncated: true, chars: 8006 })
    expect(c.text).toHaveLength(5000)
  })
})
