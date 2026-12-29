# Copión

Historial de portapapeles para macOS. Una app de [Patio Apps](https://patioapps.com).

## Descargar

[**Bajar Copión para Mac**](https://github.com/jp-programmer1/copion/releases/latest/download/Copion-mac-arm64.dmg) (Apple Silicon)

La app no está notarizada por Apple, así que la primera vez macOS la bloquea. Abrila una vez,
andá a **Ajustes del Sistema → Privacidad y seguridad** y tocá **Abrir de todos modos**.

## Correr

```bash
pnpm install
pnpm dev        # compila y abre
pnpm test       # lógica del historial
pnpm dist:mac   # genera release/Copion-mac-arm64.dmg
```

## Publicar una versión

```bash
npm version patch   # o minor, major, o un número: 1.0.0
git push --follow-tags
```

`npm version` actualiza `package.json`, hace el commit y crea el tag. Al subirlo, GitHub Actions
compila el `.dmg` y lo adjunta a la Release.

## Atajos

| Tecla | Acción |
|---|---|
| ⇧⌘V | Abrir o cerrar (se cambia en Ajustes) |
| ↑ ↓ | Moverse |
| ↩ / ⇧↩ | Pegar / pegar sin formato |
| ⌘1–9 | Pegar directo uno de los primeros nueve |
| ⌘C | Copiar sin pegar |
| ⌘P / ⌘D | Fijar / borrar |
| ⌘O | Abrir link |
| ⌘[ ⌘] | Cambiar filtro |
| ⌘, | Ajustes |

## Permisos de macOS

- **Accesibilidad**: para pegar solo. Sin él, la app copia y vos pegás con ⌘V.
- **Automatización → System Events**: macOS lo pide la primera vez que pega.
- **Pegar desde otras apps**: si macOS pregunta, elegí permitir siempre.

Sin un certificado de Apple Developer, la firma cambia en cada compilación y macOS
puede pedir de nuevo el permiso de Accesibilidad. Si quedó tildado pero no anda,
sacá Copión de la lista y volvé a agregarlo.

## Qué guarda

Textos, links, colores e imágenes, en `~/Library/Application Support/Copion`,
**sin cifrar** y legible solo por tu usuario. No usa la red.

No guarda lo que los gestores de contraseñas marcan como privado (convención de
nspasteboard.org), ni archivos copiados desde Finder, ni textos de más de un millón
de caracteres. Una contraseña copiada desde una app que no la marca **sí** se guarda.

## Estructura

- `electron/watcher.ts` detecta cambios del portapapeles
- `electron/capture.ts` lee, filtra lo privado y restaura
- `electron/history.ts` historial, búsqueda y límite (sin dependencias, con tests)
- `electron/main.ts` ventana, atajo, barra de menú y pegado
- `src/` interfaz en React
- `src/patio-ui/` base visual de Patio Apps (Patio UI): se copia entera y no se edita
- `build/icon-glyph.svg` dibujo del que salen `icon.png`, `trayTemplate.png` y `src/Mark.tsx`

## Licencia

Copyright © 2026 Juan Pablo Fernández (Patio Apps).
Interfaz adaptada a Patio UI en diciembre de 2026.

Copión es software libre bajo la [GNU General Public License v3.0](LICENSE). Podés usarlo,
modificarlo y compartirlo. Si distribuís una versión, tenés que publicar su código bajo la
misma licencia. Se ofrece sin garantía.

La tipografía Inter (SIL Open Font License 1.1) y los íconos de Lucide (ISC) tienen su propia licencia.
La app instalada incluye los textos de las licencias en `Copion.app/Contents/Resources/licenses`.
