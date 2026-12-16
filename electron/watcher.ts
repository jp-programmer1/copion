import { spawn, type ChildProcess } from 'node:child_process'
import { clipboard } from 'electron'

export interface Change {
  types: string[] | null
  source?: string
}

/**
 * Electron no avisa cuando cambia el portapapeles. En macOS dejamos corriendo un
 * script de osascript que mira `changeCount` (un número, no lee el contenido) y
 * nos dice qué tipos hay y qué app estaba al frente.
 * El NSRunLoop es necesario: sin él, `frontmostApplication` puede quedar congelada.
 * El `delay` también: `runUntilDate` vuelve al instante si no hay nada que atender.
 */
const SCRIPT = `
ObjC.import('AppKit');
function run() {
  const pb = $.NSPasteboard.generalPasteboard;
  const out = $.NSFileHandle.fileHandleWithStandardOutput;
  const say = (s) => out.writeData($(s + '\\n').dataUsingEncoding(4));
  let last = Number(pb.changeCount), tick = 0;
  say('{"ready":true}');
  while (true) {
    delay(0.35);
    $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.01));
    const n = Number(pb.changeCount);
    if (n !== last) {
      last = n;
      const front = $.NSWorkspace.sharedWorkspace.frontmostApplication;
      say(JSON.stringify({
        types: ObjC.deepUnwrap(pb.types) || [],
        source: ObjC.unwrap(front.localizedName) || undefined,
      }));
    } else if (++tick % 10 === 0) {
      say(''); // Si la app murió, esta escritura falla y el script termina.
    }
  }
}`

export function watch(onChange: (c: Change) => void): () => void {
  let child: ChildProcess | undefined
  let timer: NodeJS.Timeout | undefined
  let stopped = false

  // Respaldo si osascript no está disponible: comparar el contenido cada tanto.
  const poll = () => {
    let last: string | undefined
    const tick = async () => {
      try {
        const items = await clipboard.read()
        const types = items.flatMap((i) => i.types)
        const text = types.includes('text/plain') ? await clipboard.readText() : ''
        let size = 0
        if (!text && types.includes('image/png')) {
          size = (await items.find((i) => i.types.includes('image/png'))!.getType('image/png')).size
        }
        const key = JSON.stringify([types, text, size])
        if (last !== undefined && key !== last) onChange({ types: null })
        last = key
      } catch { /* portapapeles ocupado: se reintenta en la próxima vuelta */ }
      if (!stopped) timer = setTimeout(tick, 700)
    }
    void tick()
  }

  if (process.platform !== 'darwin') {
    poll()
  } else {
    child = spawn('/usr/bin/osascript', ['-l', 'JavaScript', '-e', SCRIPT], {
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let buffer = ''
    let done = false
    const fallback = () => {
      if (done || stopped) return
      done = true
      console.error('El vigía de osascript se cortó; sigo con el método de respaldo.')
      poll()
    }
    child.stderr!.on('data', (d) => console.error('[vigía]', String(d)))
    child.stdout!.on('data', (d) => {
      buffer += d
      const lines = buffer.split('\n')
      buffer = lines.pop()!
      for (const line of lines) {
        if (!line) continue
        const msg = JSON.parse(line)
        if (msg.types) onChange(msg)
      }
    })
    child.on('error', fallback)
    child.on('exit', fallback)
  }

  return () => {
    stopped = true
    clearTimeout(timer)
    child?.kill()
  }
}
