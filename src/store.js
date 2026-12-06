import { useSyncExternalStore, useEffect, useState } from 'react'

// Мінімальний глобальний стан UI (дані живуть у Dexie)
function initialTheme() {
  try {
    return localStorage.getItem('nytka-theme') || 'paper'
  } catch {
    return 'paper'
  }
}
export function applyTheme(t) {
  document.documentElement.dataset.theme = t
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.content = t === 'paper' ? '#f3f0ea' : '#0b0a0b'
  try { localStorage.setItem('nytka-theme', t) } catch { /* приватний режим */ }
}

let state = {
  theme: initialTheme(),
  screen: 'today', // today | timeline | inbox | chains | search
  chainId: null, // відкритий редактор ланцюжка
  captureOpen: false,
  captureText: '',
  momentId: null, // відкрита картка моменту
  settingsOpen: false,
  hidden: new Set(), // id карток, які зараз «летять» — ховаємо оригінал
  bump: null, // нав-пункт, куди щойно щось прилетіло
  toast: null,
  fresh: new Set(), // щойно додані вузли (для анімації нитки)
}
const listeners = new Set()

export function set(patch) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
  listeners.forEach((l) => l())
}
export function get() {
  return state
}
export function useStore(selector = (s) => s) {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => selector(state),
  )
}

export function setTheme(t) {
  applyTheme(t)
  import('./native.js').then((m) => m.nativeTheme(t))
  set({ theme: t })
}

export function go(screen) {
  set({ screen, chainId: null })
}
export function openChain(id) {
  set({ chainId: id, screen: 'chains' })
}

let toastTimer
export function toast(text, action, ms) {
  clearTimeout(toastTimer)
  set({ toast: { text, action, key: Date.now() } })
  toastTimer = setTimeout(() => set({ toast: null }), ms || (action ? 4500 : 2200))
}

export function useNow(interval = 30000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), interval)
    return () => clearInterval(t)
  }, [interval])
  return now
}
