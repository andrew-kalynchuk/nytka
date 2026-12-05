import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { T } from './motion.js'

// Шторка знизу з пружиною; закривається тапом по фону, Esc або свайпом вниз
export function Sheet({ open, onClose, children, label }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div key="bd" className="backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={onClose} />
          <motion.div
            key="sh"
            className="sheet"
            role="dialog"
            aria-label={label}
            initial={{ y: '100%', opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '110%', opacity: 0, transition: { type: 'spring', visualDuration: 0.2, bounce: 0 } }}
            transition={T.sheet}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            dragListener={false}
            onDragEnd={(_, i) => (i.offset.y > 90 || i.velocity.y > 500) && onClose()}
          >
            <SheetGrabber />
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}

function SheetGrabber() {
  return <div className="grabber" />
}

// Поповер-меню, прив'язане до кнопки
export function Menu({ anchor, open, onClose, children, align = 'right' }) {
  const [pos, setPos] = useState(null)
  const ref = useRef()
  useEffect(() => {
    if (!open || !anchor?.current) return
    const r = anchor.current.getBoundingClientRect()
    const w = 220
    let left = align === 'right' ? r.right - w : r.left
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8))
    const below = r.bottom + 6
    const up = window.innerHeight - below < 260
    setPos({ left, top: up ? undefined : below, bottom: up ? window.innerHeight - r.top + 6 : undefined, width: w })
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target) && !anchor.current.contains(e.target)) onClose()
    }
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, anchor, onClose, align])

  return createPortal(
    <AnimatePresence>
      {open && pos && (
        <motion.div
          ref={ref}
          className="menu"
          style={{ position: 'fixed', ...pos }}
          initial={{ opacity: 0, scale: 0.96, y: pos.bottom ? 6 : -6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
          transition={T.ui}
          onClick={(e) => e.target.closest('button') && onClose()}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
