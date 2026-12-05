import { useEffect } from 'react'
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, useReducedMotion } from 'framer-motion'
import { useStore } from '../store.js'
import { issueNo } from './Editorial.jsx'

// Журнальний фон: сітка колонок, нитки, що повільно дихають і ледь
// реагують на мишу, великий контурний знак екрана, мітки обрізу,
// вертикальний підпис і «штрихкод» випуску.
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

function mark(screen, chainId, d) {
  if (chainId) return '∞'
  switch (screen) {
    case 'today': return String(d.getDate()).padStart(2, '0')
    case 'timeline': return ROMAN[d.getMonth()]
    case 'inbox': return '№'
    case 'chains': return '∞'
    case 'search': return '?'
    case 'ai': return 'Я'
    default: return ''
  }
}

const THREADS = [
  { d: 'M-80 120 C 220 40, 380 260, 620 180 S 980 40, 1240 160 S 1560 320, 1800 200', o: 0.14, w: 1.1, depth: 18, dur: 16 },
  { d: 'M-60 640 C 180 560, 420 760, 700 660 S 1080 520, 1320 640 S 1620 780, 1820 700', o: 0.1, w: 1, depth: -26, dur: 20 },
  { d: 'M1500 -40 C 1380 180, 1520 360, 1300 520 S 1100 760, 1260 980', o: 0.08, w: 0.9, depth: 12, dur: 24 },
]

export function Backdrop() {
  const screen = useStore((s) => s.screen)
  const chainId = useStore((s) => s.chainId)
  const reduced = useReducedMotion()
  const d = new Date()
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const sx = useSpring(mx, { stiffness: 40, damping: 18 })
  const sy = useSpring(my, { stiffness: 40, damping: 18 })

  useEffect(() => {
    if (reduced) return
    const move = (e) => {
      mx.set(e.clientX / window.innerWidth - 0.5)
      my.set(e.clientY / window.innerHeight - 0.5)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [reduced, mx, my])

  const m = mark(screen, chainId, d)

  return (
    <div className="backdrop-art" aria-hidden="true">
      {/* сітка колонок */}
      <div className="bd-grid">{Array.from({ length: 12 }, (_, i) => <span key={i} />)}</div>

      {/* нитки */}
      <svg className="bd-threads" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" fill="none">
        {THREADS.map((t, i) => <Thread key={i} t={t} sx={sx} sy={sy} reduced={reduced} wine={i === 0} />)}
      </svg>

      {/* великий контурний знак екрана */}
      <div className="bd-mark-wrap">
      <AnimatePresence initial={false}>
        <motion.span
          key={m}
          className="bd-mark"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ type: 'spring', visualDuration: 0.45, bounce: 0.1 }}
        >
          {m}
        </motion.span>
      </AnimatePresence>
      </div>

      {/* мітки обрізу */}
      <span className="bd-crop tl" /><span className="bd-crop tr" /><span className="bd-crop bl" /><span className="bd-crop br" />

      {/* вертикальний підпис */}
      <span className="bd-side">Нитка — щоденник думок і моментів — випуск {issueNo(d)} — {d.getFullYear()}</span>

      {/* штрихкод випуску */}
      <span className="bd-barcode">
        <span className="bars">{BARS.map((w, i) => <i key={i} style={{ width: w }} />)}</span>
        <span className="code">9 771 {String(issueNo(d)).padStart(3, '0')} {String(d.getFullYear()).slice(2)}</span>
      </span>
    </div>
  )
}

const BARS = [2, 1, 1, 3, 1, 2, 1, 1, 2, 3, 1, 1, 2, 1, 3, 1, 2, 1, 1, 2, 1, 3, 1, 1, 2, 1, 2, 3, 1, 1]

function Thread({ t, sx, sy, reduced, wine }) {
  const x = useTransform(sx, (v) => v * t.depth)
  const y = useTransform(sy, (v) => v * t.depth * 0.6)
  return (
    <motion.g style={{ x, y }}>
      <motion.path
        d={t.d}
        stroke={wine ? 'var(--accent)' : 'var(--text)'}
        strokeOpacity={t.o}
        strokeWidth={t.w}
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={reduced ? { pathLength: 1 } : { pathLength: 1, y: [0, -10, 0] }}
        transition={reduced ? { duration: 0 } : { pathLength: { duration: 3, ease: [0.65, 0, 0.35, 1] }, y: { duration: t.dur, repeat: Infinity, ease: 'easeInOut' } }}
      />
    </motion.g>
  )
}
