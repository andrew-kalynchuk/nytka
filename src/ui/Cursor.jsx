import { useEffect, useState } from 'react'
import { useStore } from '../store.js'
import { motion, useMotionValue, useSpring, useReducedMotion } from 'framer-motion'

// Кільце, що пливе за мишею й розростається над кнопками (як на automne).
// Лише для миші; на тачі та при «Зменшити рух» не рендериться.
const INTERACTIVE = 'button, a, [role="tab"], .mcard .body, .ccard, .casecard, .sres, .grip, label.searchbox'
const BIG = '.btn.primary, .fab, .capturebtn, .sendbtn, [data-cursor]'

export function Cursor() {
  const reduced = useReducedMotion()
  const theme = useStore((st) => st.theme)
  const [enabled] = useState(() => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches)
  const x = useMotionValue(-100)
  const y = useMotionValue(-100)
  const sx = useSpring(x, { stiffness: 520, damping: 38, mass: 0.6 })
  const sy = useSpring(y, { stiffness: 520, damping: 38, mass: 0.6 })
  const [state, setState] = useState({ mode: 'idle', label: '' })
  const [down, setDown] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!enabled || reduced) return
    const move = (e) => {
      x.set(e.clientX)
      y.set(e.clientY)
      if (!visible) setVisible(true)
    }
    const over = (e) => {
      const t = e.target
      if (t.closest?.('input, textarea, select, [contenteditable]')) return setState({ mode: 'text', label: '' })
      const big = t.closest?.(BIG)
      if (big && !big.disabled) return setState({ mode: 'big', label: big.dataset.cursor || '' })
      const it = t.closest?.(INTERACTIVE)
      if (it && !it.disabled) return setState({ mode: 'hover', label: '' })
      setState({ mode: 'idle', label: '' })
    }
    const leave = () => setVisible(false)
    const d = () => setDown(true)
    const u = () => setDown(false)
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerover', over, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    window.addEventListener('pointerdown', d)
    window.addEventListener('pointerup', u)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerover', over)
      document.documentElement.removeEventListener('pointerleave', leave)
      window.removeEventListener('pointerdown', d)
      window.removeEventListener('pointerup', u)
    }
  }, [enabled, reduced, x, y, visible])

  if (!enabled || reduced) return null

  const size = { idle: 30, hover: 48, big: state.label ? 78 : 60, text: 6 }[state.mode]
  const ink = theme === 'paper' ? '20,18,19' : '236,233,230'
  const wine = theme === 'paper' ? '142,34,54' : '178,58,82'
  const fill = { idle: `rgba(${ink},0)`, hover: `rgba(${ink},0.06)`, big: `rgba(${wine},0.9)`, text: `rgba(${ink},0.8)` }[state.mode]
  const border = state.mode === 'big' ? `rgba(${wine},0)` : `rgba(${ink},0.5)`

  return (
    <>
      <motion.div
        className="cursor-ring"
        style={{ x: sx, y: sy, translateX: '-50%', translateY: '-50%' }}
        animate={{ width: size, height: size, backgroundColor: fill, borderColor: border, opacity: visible ? 1 : 0, scale: down ? 0.82 : 1 }}
        transition={{ type: 'spring', visualDuration: 0.3, bounce: 0.25 }}
      >
        {state.mode === 'big' && state.label && (
          <motion.span initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', visualDuration: 0.25, bounce: 0.3 }}>
            {state.label}
          </motion.span>
        )}
      </motion.div>
      <motion.div className="cursor-dot" style={{ x, y }} animate={{ opacity: visible && state.mode !== 'big' && state.mode !== 'text' ? 1 : 0 }} transition={{ duration: 0.15 }} />
    </>
  )
}
