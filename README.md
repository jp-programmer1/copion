# Copión

Historial de portapapeles para macOS. Una app de [Patio Apps](https://patioapps.com).

## Correr

```bash
pnpm install
pnpm dev        # compila y abre
pnpm test       # lógica del historial
pnpm dist:mac   # genera release/Copion-mac-arm64.dmg
```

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

## Licencia

Copyright © 2026 Juan Pablo Fernández (Patio Apps).

Copión es software libre bajo la [GNU General Public License v3.0](LICENSE). Podés usarlo,
modificarlo y compartirlo. Si distribuís una versión, tenés que publicar su código bajo la
misma licencia. Se ofrece sin garantía.

Las tipografías Phudu, Geist y Geist Mono tienen su propia licencia (SIL Open Font License 1.1).
La app instalada incluye los textos de las licencias en `Copion.app/Contents/Resources/licenses`.
