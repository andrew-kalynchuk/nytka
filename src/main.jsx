import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'
import { applyTheme, get } from './store.js'
import { initNative, isNative } from './native.js'
import { initOta } from './ota.js'

applyTheme(get().theme)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

initNative()
initOta()

// PWA: офлайн-кеш (лише у зібраній веб-версії; в APK файли й так усередині)
if ('serviceWorker' in navigator && import.meta.env.PROD && !isNative) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  })
}
// просимо браузер не чистити IndexedDB самовільно
navigator.storage?.persist?.().catch(() => {})
