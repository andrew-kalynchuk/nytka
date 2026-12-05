import { useRef, useState } from 'react'
import { AnimatePresence, motion, useDragControls } from 'framer-motion'
import { createPortal } from 'react-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, createChain, moveThoughtToChain } from '../db.js'
import { openChain, set, toast, useStore } from '../store.js'
import { useChains, useTagMap } from '../hooks.js'
import { IGrip, IMore, ITrash, IChains, IArrowR, IPlus } from '../ui/Icons.jsx'
import { Menu } from '../ui/Sheet.jsx'
import { T } from '../ui/motion.js'
import { EdEmpty } from '../ui/Editorial.jsx'

const ago = new Intl.RelativeTimeFormat('uk', { numeric: 'auto' })
function when(ts) {
  const diff = (ts - Date.now()) / 1000
  const a = Math.abs(diff)
  if (a < 60) return 'щойно'
  if (a < 3600) return ago.format(Math.round(diff / 60), 'minute')
  if (a < 86400) return ago.format(Math.round(diff / 3600), 'hour')
  return ago.format(Math.round(diff / 86400), 'day')
}

export function Inbox() {
  const thoughts = useLiveQuery(() => db.thoughts.filter((t) => !t.chainId).toArray().then((a) => a.sort((x, y) => y.createdAt - x.createdAt)), [])
  const chains = useChains()
  const tagMap = useTagMap()
  const [drag, setDrag] = useState(null) // { id }
  const [hot, setHot] = useState(null)
  const open = (chains || []).filter((c) => c.status === 'open')

  function hitTest(point) {
    const el = document.elementsFromPoint(point.x, point.y).find((e) => e.dataset?.drop)
    return el ? el.dataset.drop : null
  }

  async function drop(thoughtId, target) {
    if (!target) return
    if (target === 'new') {
      const c = await createChain({ fromThoughtId: thoughtId })
      openChain(c.id)
    } else {
      await moveThoughtToChain(thoughtId, target)
      const c = open.find((x) => x.id === target)
      toast(`Додано в «${(c?.title || 'ланцюжок').slice(0, 30)}»`, { label: 'Відкрити', run: () => openChain(target) })
    }
  }

  if (!thoughts) return null

  return (
    <div className="screen">
      <div className="head">
        <h1>Вхідні</h1>
        {thoughts.length > 0 && <span className="sub">{thoughts.length}</span>}
      </div>
      <p className="dek">Усе, що крутиться в голові. Розберемо, коли буде сила.</p>
      {thoughts.length === 0 ? (
        <EdEmpty title="Тиша." text="Тут з'являються думки без дати. Запиши ту, що не відпускає." onClick={() => set({ captureOpen: true })} cta="Записати думку" />
      ) : (
        <motion.div className="list" layout>
          <AnimatePresence initial={false}>
            {thoughts.map((t) => (
              <ThoughtCard
                key={t.id}
                t={t}
                tagMap={tagMap}
                chains={open}
                onDragStart={() => setDrag({ id: t.id })}
                onDrag={(p) => setHot(hitTest(p))}
                onDragEnd={(p) => {
                  const target = hitTest(p)
                  setDrag(null)
                  setHot(null)
                  drop(t.id, target)
                }}
                onDrop={(target) => drop(t.id, target)}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      )}
      <p style={{ color: 'var(--muted)', fontSize: 13, marginTop: 18, textAlign: 'center' }}>
        Тягни за <IGrip size={13} style={{ verticalAlign: -2 }} />, щоб кинути думку в ланцюжок
      </p>
      {createPortal(
        <AnimatePresence>
          {drag && (
            <motion.div className="dropzone" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={T.sheet}>
              <div className="dz-title">Кинь у ланцюжок</div>
              <div className="dz-targets">
                <div className={`dz-target ${hot === 'new' ? 'hot' : ''}`} data-drop="new"><IPlus size={14} style={{ verticalAlign: -2 }} /> Новий розбір</div>
                {open.map((c) => (
                  <div key={c.id} className={`dz-target ${hot === c.id ? 'hot' : ''}`} data-drop={c.id}>
                    {c.title || c.nodes[0]?.text || 'Без назви'}
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  )
}

function ThoughtCard({ t, tagMap, chains, onDragStart, onDrag, onDragEnd, onDrop }) {
  const controls = useDragControls()
  const hidden = useStore((s) => s.hidden.has(t.id))
  const moreRef = useRef()
  const [menu, setMenu] = useState(false)
  const [sub, setSub] = useState(false)

  async function remove() {
    await db.thoughts.delete(t.id)
    toast('Думку видалено', { label: 'Повернути', run: () => db.thoughts.add(t) })
  }

  return (
    <motion.div
      layout
      className="tcard"
      data-thought-id={t.id}
      style={{ visibility: hidden ? 'hidden' : 'visible', touchAction: 'pan-y' }}
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.18 } }}
      transition={T.ui}
      drag
      dragControls={controls}
      dragListener={false}
      dragSnapToOrigin
      dragElastic={1}
      whileDrag={{ scale: 1.03, zIndex: 45, boxShadow: '0 22px 44px rgba(0,0,0,0.55)', cursor: 'grabbing' }}
      onDragStart={onDragStart}
      onDrag={(e, i) => onDrag({ x: i.point.x - window.scrollX, y: i.point.y - window.scrollY })}
      onDragEnd={(e, i) => onDragEnd({ x: i.point.x - window.scrollX, y: i.point.y - window.scrollY })}
    >
      <span className="grip" onPointerDown={(e) => controls.start(e)} aria-label="Перетягнути"><IGrip size={18} /></span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="ttext">{t.text}</div>
        <div className="tmeta">
          <span>{when(t.createdAt)}</span>
          {(t.tagIds || []).map((id) => tagMap[id] && <span key={id} className="tagchip" style={{ '--c': tagMap[id].color }}>{tagMap[id].name}</span>)}
          <span className="tbtns">
            <button className="btn small" onClick={() => onDrop('new')}>Розібрати <IArrowR size={14} /></button>
            <button ref={moreRef} className="iconbtn" style={{ width: 32, height: 32 }} onClick={() => setMenu((v) => !v)} aria-label="Ще"><IMore size={18} /></button>
          </span>
        </div>
      </div>
      <Menu anchor={moreRef} open={menu && !sub} onClose={() => setMenu(false)}>
        {chains.length > 0 && <button onClick={(e) => (e.stopPropagation(), setSub(true))}><IChains size={16} /> В ланцюжок…</button>}
        <button className="danger" onClick={remove}><ITrash size={16} /> Видалити</button>
      </Menu>
      <Menu anchor={moreRef} open={sub} onClose={() => (setSub(false), setMenu(false))}>
        <div className="label">Додати в ланцюжок</div>
        {chains.map((c) => (
          <button key={c.id} onClick={() => onDrop(c.id)}>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title || c.nodes[0]?.text || 'Без назви'}</span>
          </button>
        ))}
      </Menu>
    </motion.div>
  )
}
