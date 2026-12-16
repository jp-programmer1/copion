import { expect, it } from 'vitest'
import pkg from '../package.json'

// macOS guarda las tildes descompuestas en disco y Electron compara las rutas byte a byte:
// con "Copión" acá, la app instalada se cierra apenas abre. El nombre visible va aparte,
// en CFBundleDisplayName.
it('productName no lleva tildes', () => {
  expect(pkg.productName).toMatch(/^[\x20-\x7e]+$/)
})
