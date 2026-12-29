import { useEffect, useId, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { LIMITS, SHORTCUTS, type AppState, type Settings } from '../shared/types'
import { Badge, Button, IconButton } from './patio-ui/react/base'
import { Segmented } from './patio-ui/react/inputs'

export function SettingsDialog({ state, onState, onToast, onClose }: {
  state: AppState
  onState: (s: AppState) => void
  onToast: (t: string) => void
  onClose: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const box = useRef<HTMLDialogElement>(null)
  const { settings } = state
  const update = async (patch: Partial<Settings>) => onState(await window.patio.updateSettings(patch))
  useEffect(() => { box.current?.showModal(); box.current?.focus() }, [])

  return (
    <dialog
      className="pui-modal settings"
      ref={box}
      tabIndex={-1}
      aria-label="Ajustes"
      onCancel={(e) => { e.preventDefault(); onClose() }}
    >
      <header className="pui-modal__head">
        <h2 className="pui-modal__title">Ajustes</h2>
        <IconButton label="Cerrar" variant="neutral" onClick={onClose}><X aria-hidden /></IconButton>
      </header>

      <div className="pui-modal__body">
        <Row label="Atajo" hint={state.shortcutOk ? 'Abre y cierra el panel.' : 'Otra app ya usa este atajo. Elegí otro.'} warn={!state.shortcutOk}>
          <Segmented
            label="Atajo"
            options={SHORTCUTS.map((s) => ({ ...s }))}
            value={settings.shortcut}
            onChange={(shortcut) => void update({ shortcut })}
          />
        </Row>
        <Row label="Clips que guarda" hint="Los fijados no cuentan.">
          <Segmented
            label="Clips que guarda"
            options={LIMITS.map((l) => ({ value: String(l), label: l }))}
            value={String(settings.limit)}
            onChange={(limit) => void update({ limit: Number(limit) })}
          />
        </Row>
        <Toggle label="Abrir al iniciar la Mac" on={settings.openAtLogin} onToggle={(openAtLogin) => update({ openAtLogin })} />
        <Toggle
          label="Pausar el historial"
          hint="No guarda nada hasta que lo reanudes."
          on={settings.paused}
          onToggle={(paused) => update({ paused })}
        />
        <Row
          label="Pegar directo"
          hint={state.canPaste ? 'Permiso de Accesibilidad activo.' : 'Necesita el permiso de Accesibilidad. Sin él, solo copia.'}
        >
          {state.canPaste
            ? <Badge tone="ok"><Check aria-hidden />Listo</Badge>
            : <Button variant="secondary" onClick={() => void window.patio.askPermission()}>Dar permiso</Button>}
        </Row>
        <Row label="Vaciar historial" hint="Borra todo menos los fijados. No se puede deshacer.">
          {confirming ? (
            <>
              <Button variant="outline" autoFocus onClick={() => setConfirming(false)}>Cancelar</Button>
              <Button
                variant="danger"
                onClick={async () => { await window.patio.clear(); onToast('Historial vaciado'); onClose() }}
              >
                Sí, vaciar
              </Button>
            </>
          ) : (
            <Button variant="danger-soft" onClick={() => setConfirming(true)}>Vaciar</Button>
          )}
        </Row>
        <p className="settings-foot">Copión {state.version} · Mendoza, AR</p>
      </div>
    </dialog>
  )
}

function Row({ label, hint, warn, children }: {
  label: string; hint?: string; warn?: boolean; children: React.ReactNode
}) {
  return (
    <div className="setting">
      <div className="setting-text"><h3>{label}</h3>{hint && <p className={warn ? 'warn' : undefined}>{hint}</p>}</div>
      <div className="setting-control">{children}</div>
    </div>
  )
}

function Toggle({ label, hint, on, onToggle }: {
  label: string; hint?: string; on: boolean; onToggle: (v: boolean) => void
}) {
  const id = useId()
  return (
    <label className="setting">
      <span className="setting-text"><b>{label}</b>{hint && <span className="hint" id={id}>{hint}</span>}</span>
      <input
        type="checkbox"
        role="switch"
        className="pui-switch"
        aria-label={label}
        aria-describedby={hint && id}
        checked={on}
        onChange={(e) => onToggle(e.target.checked)}
      />
    </label>
  )
}
