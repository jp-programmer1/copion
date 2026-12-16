import type { CopionApi } from '../shared/types'

declare global {
  interface Window { patio: CopionApi }
}
