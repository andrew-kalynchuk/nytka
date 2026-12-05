import { AnimatePresence, motion } from 'framer-motion'
import { useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { set, get } from '../store.js'
import { T } from './motion.js'

// «Картка злітає з шторки на своє місце»: клон летить від прев'ю до цілі.
// Якщо цілі на екрані немає — летить у відповідний пункт навігації й зникає там.
let flights = []
const subs = new Set()
const emit = () => subs.forEach((s) => s())

function waitFor(selector, timeout = 450) {
  return new Promise((resolve) => {
    const t0 = performance.now()
    const tick = () => {
      const els = [...document.querySelectorAll(selector)].filter((el) => el.offsetParent !== null || el.getClientRects().length)
      if (els.length) return resolve(els[0])
      if (performance.now() - t0 > timeout) return resolve(null)
      requestAnimationFrame(tick)
    }
    tick()
  })
}

export async function fly({ id, fromEl, html, targetSelector, navKey }) {
  if (!fromEl) return
  const from = fromEl.getBoundingClientRect()
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduced) return bumpNav(navKey)
  set((s) => ({ hidden: new Set(s.hidden).add(id) }))
  const key = Math.random()
  flights = [...flights, { key, id, from, to: null, html, navKey, phase: 'wait' }]
  emit()

  let target = targetSelector ? await waitFor(targetSelector) : null
  // ціль має бути у видимій частині екрана
  if (target) {
    const r = target.getBoundingClientRect()
    if (r.bottom < 0 || r.top > window.innerHeight) target = null
  }
  let to, toNav = false
  if (target) {
    // невелика пауза, щоб список устиг розсунутись
    await new Promise((r) => setTimeout(r, 30))
    to = target.getBoundingClientRect()
  } else {
    const nav = [...document.querySelectorAll(`[data-nav="${navKey}"]`)].find((el) => el.getClientRects().length)
    if (nav) {
      const r = nav.getBoundingClientRect()
      to = { left: r.left + r.width / 2 - 20, top: r.top + r.height / 2 - 10, width: 40, height: 20 }
      toNav = true
    }
  }
  if (!to) {
    land(key, id)
    return
  }
  flights = flights.map((f) => (f.key === key ? { ...f, to, toNav, phase: 'fly' } : f))
  emit()
}

function land(key, id, navKey) {
  flights = flights.filter((f) => f.key !== key)
  emit()
  const hidden = new Set(get().hidden)
  hidden.delete(id)
  set({ hidden })
  if (navKey) bumpNav(navKey)
}

function bumpNav(navKey) {
  if (!navKey) return
  set({ bump: { key: navKey, t: Date.now() } })
}

export function FlyLayer() {
  const list = useSyncExternalStore(
    (l) => (subs.add(l), () => subs.delete(l)),
    () => flights,
  )
  return createPortal(
    <AnimatePresence>
      {list.map((f) => (
        <motion.div
          key={f.key}
          className="flyer"
          style={{ left: 0, top: 0, width: f.from.width, height: f.from.height }}
          initial={{ x: f.from.left, y: f.from.top, scaleX: 1, scaleY: 1, opacity: 1 }}
          animate={
            f.phase === 'fly'
              ? {
                  x: f.to.left,
                  y: f.to.top,
                  scaleX: f.to.width / f.from.width,
                  scaleY: f.to.height / f.from.height,
                  opacity: f.toNav ? 0.15 : 1,
                }
              : { x: f.from.left, y: f.from.top - 8 }
          }
          transition={T.fly}
          onAnimationComplete={() => f.phase === 'fly' && land(f.key, f.id, f.toNav ? f.navKey : null)}
          dangerouslySetInnerHTML={{ __html: f.html }}
        />
      ))}
    </AnimatePresence>,
    document.body,
  )
}

