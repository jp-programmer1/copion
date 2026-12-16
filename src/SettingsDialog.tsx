import { useEffect, useRef, useState } from 'react'
import { LIMITS, SHORTCUTS, type AppState, type Settings } from '../shared/types'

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
  useEffect(() => { box.current?.showModal() }, [])

  return (
    <dialog
      className="dialog"
      ref={box}
      aria-label="Ajustes"
      onCancel={(e) => { e.preventDefault(); onClose() }}
    >
      <header>
        <h2>Ajustes</h2>
        <button className="pill" onClick={onClose}>Cerrar</button>
      </header>

      <Row label="Atajo" hint={state.shortcutOk ? 'Abre y cierra el panel.' : 'Otra app ya usa este atajo. Elegí otro.'} warn={!state.shortcutOk}>
        <Choices options={SHORTCUTS} value={settings.shortcut} onPick={(shortcut) => update({ shortcut })} />
      </Row>
      <Row label="Guardar" hint="Los fijados no cuentan.">
        <Choices
          options={LIMITS.map((l) => ({ value: l, label: `${l} clips` }))}
          value={settings.limit}
          onPick={(limit) => update({ limit })}
        />
      </Row>
      <Row label="Abrir al iniciar la Mac">
        <Check label="Abrir al iniciar la Mac" on={settings.openAtLogin} onToggle={(openAtLogin) => update({ openAtLogin })} />
      </Row>
      <Row label="Pausar el historial" hint="No guarda nada hasta que lo reanudes.">
        <Check label="Pausar el historial" on={settings.paused} onToggle={(paused) => update({ paused })} />
      </Row>
      <Row
        label="Pegar directo"
        hint={state.canPaste ? 'Permiso de Accesibilidad activo.' : 'Necesita el permiso de Accesibilidad. Sin él, solo copia.'}
      >
        {state.canPaste
          ? <span className="tag">Listo</span>
          : <button className="pill pill-green" onClick={() => void window.patio.askPermission()}>Dar permiso</button>}
      </Row>
      <Row label="Vaciar historial" hint="Borra todo menos los fijados. No se puede deshacer.">
        {confirming ? (
          <>
            <button className="pill" onClick={() => setConfirming(false)}>Cancelar</button>
            <button
              className="pill pill-red"
              onClick={async () => { await window.patio.clear(); onToast('Historial vacío.'); onClose() }}
            >
              Sí, vaciar
            </button>
          </>
        ) : (
          <button className="pill" onClick={() => setConfirming(true)}>Vaciar</button>
        )}
      </Row>
      <p className="dialog-foot">[ Copión {state.version} — Mendoza, AR ]</p>
    </dialog>
  )
}

function Row({ label, hint, warn, children }: {
  label: string; hint?: string; warn?: boolean; children: React.ReactNode
}) {
  return (
    <div className="setting">
      <div><h3>{label}</h3>{hint && <p className={warn ? 'warn' : ''}>{hint}</p>}</div>
      <div className="setting-control">{children}</div>
    </div>
  )
}

function Choices<T extends string | number>({ options, value, onPick }: {
  options: readonly { value: T; label: string }[]; value: T; onPick: (v: T) => void
}) {
  return options.map((o) => (
    <button key={o.value} className="pill pill-choice" aria-pressed={o.value === value} onClick={() => onPick(o.value)}>
      {o.label}
    </button>
  ))
}

function Check({ label, on, onToggle }: { label: string; on: boolean; onToggle: (v: boolean) => void }) {
  return <input type="checkbox" aria-label={label} checked={on} onChange={(e) => onToggle(e.target.checked)} />
}
