import { createRoot } from 'react-dom/client'
import './tokens.css'
import './host.css'
import { App } from './App'
const root = createRoot(document.getElementById('root')!)
if (location.pathname.replace(/\/$/, '') === '/demo') {
  void import('./Demo').then(({ Demo }) => root.render(<Demo />))
} else {
  root.render(<App />)
}
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js')
