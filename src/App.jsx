import { useEffect, useRef } from 'react'
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db.js'
import { useStore, set, go, get } from './store.js'
import { Today } from './screens/Today.jsx'
import { Timeline } from './screens/Timeline.jsx'
import { Inbox } from './screens/Inbox.jsx'
import { Chains } from './screens/Chains.jsx'
import { ChainEditor } from './screens/ChainEditor.jsx'
import { Search } from './screens/Search.jsx'
import { Assistant } from './screens/Assistant.jsx'
import { QuickCapture } from './ui/QuickCapture.jsx'
import { MomentSheet } from './ui/MomentSheet.jsx'
import { SettingsSheet } from './ui/SettingsSheet.jsx'
import { FlyLayer } from './ui/Fly.jsx'
import { Cursor } from './ui/Cursor.jsx'
import { Backdrop } from './ui/Backdrop.jsx'
import { IToday, ITimeline, IInbox, IChains, ISearch, IPlus, IGear, ISpark, Logo } from './ui/Icons.jsx'
import { T } from './ui/motion.js'

const NAV = [
  ['today', 'Сьогодні', IToday],
  ['timeline', 'Таймлайн', ITimeline],
  ['inbox', 'Вхідні', IInbox],
  ['chains', 'Ланцюжки', IChains],
  ['search', 'Пошук', ISearch],
  ['ai', 'ШІ', ISpark],
]
const SCREENS = { today: Today, timeline: Timeline, inbox: Inbox, chains: Chains, search: Search, ai: Assistant }

export default function App() {
  const screen = useStore((s) => s.screen)
  const chainId = useStore((s) => s.chainId)
  const mainRef = useRef()
  const inboxCount = useLiveQuery(() => db.thoughts.filter((t) => !t.chainId).count(), [])

  useEffect(() => {
    // ярлик «Швидкий запис» з іконки застосунку
    if (new URLSearchParams(location.search).has('capture')) set({ captureOpen: true })
  }, [])

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [screen, chainId])

  // клавіші: N — запис, / — пошук, 1–5 — екрани
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey || e.altKey) return
      const s = get()
      if (s.captureOpen || s.momentId || s.settingsOpen) return
      if (e.key === 'n' || e.key === 'т' || e.key === 'N' || e.key === 'Т') { e.preventDefault(); set({ captureOpen: true }) }
      else if (e.key === '/' || e.key === '.') { e.preventDefault(); go('search') }
      else if (e.key >= '1' && e.key <= '6') go(NAV[+e.key - 1][0])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const Screen = SCREENS[screen]
  const key = chainId ? 'chain-' + chainId : screen

  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <div className="app">
          <aside className="sidebar">
            <div className="brand"><Logo /> Нитка</div>
            {NAV.map(([k, label, Icon], i) => (
              <button key={k} data-nav={k} className={`sidebtn ${screen === k ? 'active' : ''}`} onClick={() => go(k)}>
                {screen === k && <motion.span className="sidebg" layoutId="sidebg" transition={T.ui} />}
                <NavIcon k={k} Icon={Icon} />
                {label}
                {k === 'inbox' && inboxCount > 0 ? <span className="count">{inboxCount}</span> : <kbd style={{ opacity: 0.6 }}>{i + 1}</kbd>}
              </button>
            ))}
            <button className="capturebtn" data-cursor="запис" onClick={() => set({ captureOpen: true })}>
              <IPlus size={18} /> Записати <kbd>N</kbd>
            </button>
            <div className="sidefoot">
              <button className="sidebtn" onClick={() => set({ settingsOpen: true })}><IGear size={18} /> Дані й копія</button>
            </div>
          </aside>

          <Backdrop />
          <main className="main" ref={mainRef}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={key}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={T.screen}
                style={{ minHeight: '100%' }}
              >
                {chainId ? <ChainEditor id={chainId} /> : <Screen />}
              </motion.div>
            </AnimatePresence>
          </main>

          <nav className="bottomnav">
            {NAV.map(([k, label, Icon]) => (
              <button key={k} data-nav={k} className={`navbtn ${screen === k ? 'active' : ''}`} onClick={() => go(k)}>
                {screen === k && <motion.span className="navdot" layoutId="navdot" transition={T.ui} />}
                <NavIcon k={k} Icon={Icon} size={22} />
                {k === 'inbox' && inboxCount > 0 && <span className="badge">{inboxCount}</span>}
                {label}
              </button>
            ))}
          </nav>
          <motion.button className={`fab ${screen === 'ai' && !chainId ? 'fab-hidden' : ''}`} onClick={() => set({ captureOpen: true })} whileTap={{ scale: 0.92 }} aria-label="Швидкий запис">
            <IPlus size={22} />
            <span className="fab-label">Записати</span>
          </motion.button>
        </div>
        <div className="statusbar-scrim" />
        <QuickCapture />
        <MomentSheet />
        <SettingsSheet />
        <FlyLayer />
        <Toast />
        <Cursor />
      </LayoutGroup>
    </MotionConfig>
  )
}

function NavIcon({ k, Icon, size = 20 }) {
  const bump = useStore((s) => (s.bump?.key === k ? s.bump.t : 0))
  return (
    <motion.span
      key={bump}
      className="navicon"
      style={{ display: 'inline-grid' }}
      initial={bump ? { scale: 1.45 } : false}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', visualDuration: 0.4, bounce: 0.5 }}
    >
      <Icon size={size} />
    </motion.span>
  )
}

function Toast() {
  const t = useStore((s) => s.toast)
  return (
    <AnimatePresence>
      {t && (
        <motion.div key={t.key} className="toast" initial={{ opacity: 0, y: 12, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: 8, x: '-50%' }} transition={T.ui}>
          {t.text}
          {t.action && <button onClick={() => (t.action.run(), set({ toast: null }))}>{t.action.label}</button>}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
