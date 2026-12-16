import { createRoot } from 'react-dom/client'
import '@fontsource/phudu/latin-300.css'
import '@fontsource/phudu/latin-700.css'
import '@fontsource/geist-mono/latin-500.css'
import '@fontsource/geist-sans/latin-400.css'
import '@fontsource/geist-sans/latin-500.css'
import './styles.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(<App />)
