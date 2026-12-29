import { execFile } from 'node:child_process'
import path from 'node:path'
import { promisify } from 'node:util'
import {
  app, BrowserWindow, dialog, globalShortcut, ipcMain, Menu, nativeImage, nativeTheme, screen, shell,
  systemPreferences, Tray,
} from 'electron'
import { LIMITS, SHORTCUTS, type AppState, type Filter, type Settings, type UseMode } from '../shared/types'
import { capture, restore } from './capture'
import { History } from './history'
import { adoptOldData, Storage } from './storage'
import { watch, type Change } from './watcher'

const PATIO_URL = 'https://patioapps.com'
const isMac = process.platform === 'darwin'
const run = promisify(execFile)
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Carpeta fija y sin tilde, para que no dependa del nombre visible de la app.
if (!app.commandLine.hasSwitch('user-data-dir')) {
  app.setPath('userData', path.join(app.getPath('appData'), 'Copion'))
}
if (!app.requestSingleInstanceLock()) app.quit()

let win: BrowserWindow
let tray: Tray
let storage: Storage
let settings: Settings
let history: History
let shortcutOk = false
let stopWatching = () => {}
let quitting = false
let ownImageAt = 0

const canPaste = () => isMac && systemPreferences.isTrustedAccessibilityClient(false)
const state = (): AppState => ({ settings, canPaste: canPaste(), shortcutOk, version: app.getVersion() })
const notify = (channel: string) => { if (win && !win.isDestroyed()) win.webContents.send(channel) }

function persist() {
  storage.saveClips(history.clips)
  notify('changed')
}

// Las copias se procesan de a una para que no se pisen.
let queue = Promise.resolve()
function onClipboard(change: Change) {
  if (settings.paused) return
  queue = queue
    .then(async () => {
      const got = await capture(change)
      if (!got || settings.paused) return
      // macOS puede recodificar la imagen que acabamos de copiar: no duplicarla.
      if (got.png && Date.now() - ownImageAt < 1500) return
      if (got.png) storage.saveImage(got.clip.id!, got.png)
      storage.dropImages(history.add(got.clip))
      persist()
    })
    .catch((err) => console.error('No pude guardar el clip:', err))
}

// Los fondos de Patio UI: se ven un instante, antes de que cargue la interfaz.
const background = () => (nativeTheme.shouldUseDarkColors ? '#11140f' : '#ffffff')

function createWindow() {
  win = new BrowserWindow({
    width: 940,
    height: 600,
    show: false,
    frame: false,
    resizable: false,
    fullscreenable: false,
    maximizable: false,
    minimizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    // Un panel recibe el teclado sin sacarle el foco a la app donde estabas.
    ...(isMac ? { type: 'panel' } : {}),
    backgroundColor: background(),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true },
  })
  if (isMac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  nativeTheme.on('updated', () => win.setBackgroundColor(background()))
  win.on('blur', () => { if (!process.env.COPION_TEST) hide() })
  win.on('close', (e) => { if (!quitting) { e.preventDefault(); hide() } })
  void win.loadFile(path.join(__dirname, '../dist/index.html'))
}

function show() {
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  const [w, h] = win.getSize()
  win.setPosition(
    Math.round(workArea.x + (workArea.width - w) / 2),
    Math.round(workArea.y + (workArea.height - h) / 3),
  )
  if (isMac && app.isHidden()) app.show()
  win.show()
  win.focus()
  notify('shown')
}

function hide() {
  if (!win.isVisible()) return
  win.hide()
  // Por si macOS activó la app: al ocultarla, el foco vuelve a la anterior.
  if (isMac && app.isActive()) app.hide()
}

const toggle = () => (win.isVisible() ? hide() : show())

function bindShortcut(): boolean {
  globalShortcut.unregisterAll()
  try {
    shortcutOk = globalShortcut.register(settings.shortcut, toggle)
  } catch {
    shortcutOk = false
  }
  return shortcutOk
}

function buildTray() {
  const label = SHORTCUTS.find((s) => s.value === settings.shortcut)?.label ?? ''
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: `Abrir Copión  ${label}`, click: show },
    { type: 'separator' },
    {
      label: 'Pausar el historial', type: 'checkbox', checked: settings.paused,
      click: (i) => applySettings({ paused: i.checked }),
    },
    { label: 'Ajustes…', click: () => { show(); notify('settings') } },
    { type: 'separator' },
    { label: 'Acerca de Copión', click: () => { app.showAboutPanel() } },
    { label: 'Ir a Patio Apps', click: () => void shell.openExternal(PATIO_URL) },
    { type: 'separator' },
    { label: 'Salir', click: () => app.quit() },
  ]))
  tray.setToolTip(settings.paused ? 'Copión (en pausa)' : 'Copión')
}

function applySettings(patch: Partial<Settings>): AppState {
  const next = { ...settings }
  if (SHORTCUTS.some((s) => s.value === patch.shortcut)) next.shortcut = patch.shortcut!
  if (LIMITS.some((l) => l === patch.limit)) next.limit = patch.limit!
  if (typeof patch.paused === 'boolean') next.paused = patch.paused
  if (typeof patch.openAtLogin === 'boolean') next.openAtLogin = patch.openAtLogin
  const before = settings
  settings = next

  if (next.shortcut !== before.shortcut) bindShortcut()
  if (next.openAtLogin !== before.openAtLogin && isMac) {
    app.setLoginItemSettings({ openAtLogin: next.openAtLogin })
  }
  history.limit = next.limit
  storage.dropImages(history.trim())
  storage.saveSettings(settings)
  buildTray()
  persist()
  return state()
}

async function useClip(id: string, mode: UseMode) {
  const clip = history.get(id)
  if (!clip) return 'missing' as const
  if (clip.kind === 'image') ownImageAt = Date.now()
  await restore(clip, clip.kind === 'image' ? storage.loadImage(id) : null, mode === 'plain')
  clip.copiedAt = Date.now()
  history.clips = [clip, ...history.clips.filter((c) => c !== clip)]
  persist()
  if (mode === 'copy' || !canPaste()) return 'copied' as const

  hide()
  await wait(140) // Tiempo para que el foco vuelva a la app anterior.
  try {
    await run('/usr/bin/osascript', [
      '-e', 'tell application "System Events" to keystroke "v" using command down',
    ])
    return 'pasted' as const
  } catch (err) {
    console.error('No pude pegar:', err)
    void dialog.showMessageBox({
      message: 'El clip quedó copiado, pero no lo pude pegar.',
      detail: 'Pegalo con ⌘V. Para que se pegue solo, habilitá Copión en Ajustes del Sistema → Privacidad y seguridad → Accesibilidad, y System Events en Automatización.',
    })
    return 'copied' as const
  }
}

function registerIpc() {
  ipcMain.handle('query', (_e, q: string, filter: Filter) => history.query(String(q), filter))
  ipcMain.handle('image', (_e, id: string) => {
    const png = history.get(id)?.kind === 'image' ? storage.loadImage(id) : null
    return png ? `data:image/png;base64,${png.toString('base64')}` : null
  })
  ipcMain.handle('use', (_e, id: string, mode: UseMode) => useClip(id, mode))
  ipcMain.handle('togglePin', (_e, id: string) => {
    const clip = history.get(id)
    if (clip) clip.pinned = !clip.pinned
    storage.dropImages(history.trim())
    persist()
  })
  ipcMain.handle('remove', (_e, id: string) => { storage.dropImages(history.remove(id)); persist() })
  ipcMain.handle('clear', () => { storage.dropImages(history.clear()); persist() })
  ipcMain.handle('openLink', async (_e, id: string) => {
    const clip = history.get(id)
    if (clip?.kind !== 'link') return
    hide()
    await shell.openExternal(clip.text.trim())
  })
  ipcMain.handle('openPatio', () => shell.openExternal(PATIO_URL))
  ipcMain.handle('hide', hide)
  ipcMain.handle('state', state)
  ipcMain.handle('updateSettings', (_e, patch: Partial<Settings>) => applySettings(patch))
  ipcMain.handle('askPermission', () => {
    if (isMac) systemPreferences.isTrustedAccessibilityClient(true)
  })
}

app.setAboutPanelOptions({
  applicationName: 'Copión',
  applicationVersion: app.getVersion(),
  credits: 'Una app de Patio Apps — hecha en Mendoza.\npatioapps.com',
  copyright: '© 2026 Juan Pablo Fernández (Patio Apps). Licencia GPL-3.0.',
})

app.on('second-instance', show)
app.on('activate', show)
app.on('window-all-closed', () => {})
app.on('before-quit', () => { quitting = true })
app.on('will-quit', () => { stopWatching(); globalShortcut.unregisterAll() })

void app.whenReady().then(() => {
  if (isMac) app.dock?.hide()
  try {
    adoptOldData(path.join(app.getPath('appData'), 'Portapapeles'), app.getPath('userData'))
  } catch (err) {
    console.error('No pude traer el historial anterior:', err)
  }
  storage = new Storage(app.getPath('userData'))
  settings = storage.loadSettings()
  history = new History(storage.loadClips(), settings.limit)
  registerIpc()
  createWindow()
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, '../build/trayTemplate.png')))
  buildTray()
  bindShortcut()
  stopWatching = watch(onClipboard)
  // La primera vez se abre sola, para que se note que está corriendo.
  win.webContents.once('did-finish-load', () => {
    if (!history.clips.length || !shortcutOk) show()
  })
})
