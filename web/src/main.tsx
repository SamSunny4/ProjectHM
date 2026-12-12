import { createRoot } from 'react-dom/client'
import './tokens.css'
import './host.css'
import { App } from './App'
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js')
