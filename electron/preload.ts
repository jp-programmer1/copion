import { contextBridge, ipcRenderer } from 'electron'
import type { CopionApi } from '../shared/types'

const on = (channel: string) => (cb: () => void) => {
  const fn = () => cb()
  ipcRenderer.on(channel, fn)
  return () => { ipcRenderer.off(channel, fn) }
}
const call = (channel: string) => (...args: unknown[]) => ipcRenderer.invoke(channel, ...args)

const api: CopionApi = {
  query: call('query'),
  image: call('image'),
  use: call('use'),
  togglePin: call('togglePin'),
  remove: call('remove'),
  clear: call('clear'),
  openLink: call('openLink'),
  openPatio: call('openPatio'),
  hide: call('hide'),
  state: call('state'),
  updateSettings: call('updateSettings'),
  askPermission: call('askPermission'),
  onChange: on('changed'),
  onShow: on('shown'),
  onSettings: on('settings'),
}
contextBridge.exposeInMainWorld('patio', api)
