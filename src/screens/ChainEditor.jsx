import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motion, Reorder, useDragControls, AnimatePresence } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, NODE_TYPES, NODE_ORDER, suggestNext, uid, addMoment, deleteChain } from '../db.js'
import { set, get, useStore, toast } from '../store.js'
import { parseCapture, endOfDay } from '../lib/parse.js'
import { formatDate, addDays } from '../lib/time.js'
import { IBack, IGrip, ITrash, ILink, IMore, IFlag, IX } from '../ui/Icons.jsx'
import { Menu } from '../ui/Sheet.jsx'
import { T, spring } from '../ui/motion.js'
import { GestaltEditor } from './GestaltEditor.jsx'

function useAutosize(ref, value) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = el.scrollHeight + 'px'
  }, [ref, value])
}

export function ChainEditor({ id }) {
  const chain = useLiveQuery(() => db.chains.get(id), [id])
  const nodes = useLiveQuery(() => db.thoughts.where('chainId').equals(id).sortBy('order'), [id])
  const moment = useLiveQuery(() => (chain?.momentId ? db.moments.get(chain.momentId) : null), [chain?.momentId])
  const [order, setOrder] = useState([])
  const [dragging, setDragging] = useState(false)
  const [justResolved, setJustResolved] = useState(false)
  const [title, setTitle] = useState(null)
  const titleRef = useRef()
  const fresh = useStore((s) => s.fresh)
  useAutosize(titleRef, title)

  // синхронізація порядку з базою (поки не тягнемо)
  useEffect(() => {
    if (nodes && !dragging) setOrder(nodes.map((n) => n.id))
  }, [nodes, dragging])
  useEffect(() => {
    if (chain && title === null) setTitle(chain.title || '')
  }, [chain, title])

  if (chain === undefined || !nodes) return <div className="screen" />
  if (chain === null) {
    return (
      <div className="screen">
        <button className="iconbtn" onClick={() => set({ chainId: null })}><IBack /></button>
        <div className="empty" style={{ marginTop: 20 }}>Ланцюжок видалено</div>
      </div>
    )
  }

  if (chain.mode === 'gestalt') return <GestaltEditor key={chain.id} chain={chain} nodes={nodes} moment={moment} />

  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]))
  const list = order.map((i) => byId[i]).filter(Boolean)
  const last = list[list.length - 1]
  const suggested = suggestNext(last?.nodeType, list)
  const concIdx = list.findIndex((n) => n.nodeType === 'conclusion')
  const conclusion = list.find((n) => n.nodeType === 'conclusion' && n.text.trim())
  const action = list.find((n) => n.nodeType === 'action' && n.text.trim())
  const canFinish = !!(conclusion && action)
  const resolved = chain.status === 'resolved'

  async function addNode(type) {
    const nid = uid()
    const maxOrder = list.length ? Math.max(...list.map((n) => n.order)) : -1
    set((s) => ({ fresh: new Set(s.fresh).add(nid) }))
    await db.thoughts.add({ id: nid, text: '', nodeType: type, chainId: id, order: maxOrder + 1, tagIds: [], createdAt: Date.now(), updatedAt: Date.now() })
    setTimeout(() => {
      document.querySelector(`[data-node-id="${nid}"] textarea`)?.focus()
    }, 380)
    setTimeout(() => set((s) => { const f = new Set(s.fresh); f.delete(nid); return { fresh: f } }), 1200)
  }

  async function persistOrder() {
    await db.transaction('rw', db.thoughts, async () => {
      for (let i = 0; i < order.length; i++) await db.thoughts.update(order[i], { order: i })
    })
  }

  async function finish() {
    await db.chains.update(id, { status: 'resolved', conclusion: conclusion.text.trim(), nextAction: action.text.trim() })
    setJustResolved(true)
    setTimeout(() => setJustResolved(false), 1400)
  }

  async function saveTitle(v) {
    setTitle(v)
    await db.chains.update(id, { title: v })
  }

  // кількість сегментів нитки до висновку — для підсвітки
  const hlCount = resolved && concIdx > 0 ? concIdx : 0

  return (
    <motion.div className="editor">
      <motion.div className="ebg" layoutId={`chain-bg-${id}`} transition={T.screen} style={{ borderRadius: 0 }} />
      <div className="ein screen">
        <div className="ehead">
          <button className="iconbtn" onClick={() => set({ chainId: null })} aria-label="Назад"><IBack /></button>
          <EditorMenu chain={chain} nodes={list} />
        </div>
        <motion.div layoutId={`chain-title-${id}`} transition={T.screen}>
          <textarea
            ref={titleRef}
            rows={1}
            className="etitle"
            placeholder="Яке питання розбираємо?"
            value={title ?? ''}
            onChange={(e) => saveTitle(e.target.value)}
          />
        </motion.div>
        <div className="row" style={{ gap: 12 }}>
          <span className={`estatus ${resolved ? 'res' : ''}`}>{resolved ? '● Розібрано' : '○ Відкритий'}</span>
          {moment && (
            <button className="linked" onClick={() => set({ momentId: moment.id })}>
              <ILink size={14} /> {moment.title} · {formatDate(moment.date, { withWeekday: false })}
            </button>
          )}
        </div>

        <Reorder.Group as="ol" axis="y" values={order} onReorder={setOrder} className="thread">
          {list.map((n, i) => (
            <NodeItem
              key={n.id}
              node={n}
              index={i}
              nextId={list[i + 1]?.id}
              isLast={i === list.length - 1}
              fresh={fresh}
              dragging={dragging}
              highlight={i < hlCount}
              hlDelay={justResolved ? (i * T.resolve) / Math.max(hlCount, 1) / 1000 : null}
              hlDur={T.resolve / Math.max(hlCount, 1) / 1000}
              glow={resolved && i <= concIdx}
              glowDelay={justResolved ? (i * T.resolve) / Math.max(concIdx, 1) / 1000 : 0}
              onDragStart={() => setDragging(true)}
              onDragEnd={async () => {
                await persistOrder()
                setDragging(false)
              }}
              chain={chain}
            />
          ))}
        </Reorder.Group>

        <div className="adder">
          <div className="rail"><span className="plus">+</span></div>
          <div className="types">
            {[suggested, ...NODE_ORDER.filter((t) => t !== suggested)].map((t) => (
              <button key={t} className={`typechip ${t === suggested ? 'sug' : ''}`} style={{ '--c': NODE_TYPES[t].color }} onClick={() => addNode(t)}>
                {NODE_TYPES[t].label}
              </button>
            ))}
          </div>
        </div>

        <div className="finish">
          {resolved ? (
            <button className="btn" onClick={() => db.chains.update(id, { status: 'open' })}>Відкрити знову</button>
          ) : (
            <>
              <button className="btn primary" disabled={!canFinish} onClick={finish}>Завершити розбір</button>
              {!canFinish && (
                <span className="req">
                  Потрібні: <b className={conclusion ? 'ok' : ''}>Висновок {conclusion ? '✓' : ''}</b> і <b className={action ? 'ok' : ''}>Дія {action ? '✓' : ''}</b>
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </motion.div>
  )
}

function NodeItem({ node, nextId, isLast, fresh, dragging, highlight, hlDelay, hlDur, glow, glowDelay, onDragStart, onDragEnd, chain }) {
  const controls = useDragControls()
  const [text, setText] = useState(node.text)
  const [focused, setFocused] = useState(false)
  const [typeMenu, setTypeMenu] = useState(false)
  const typeRef = useRef()
  const taRef = useRef()
  const saveTimer = useRef()
  const [isDragging, setIsDragging] = useState(false)
  const meta = NODE_TYPES[node.nodeType] || NODE_TYPES.thought
  const isFresh = fresh.has(node.id)
  const linkedMoment = useLiveQuery(() => (node.momentId ? db.moments.get(node.momentId) : null), [node.momentId])
  useAutosize(taRef, text)

  useEffect(() => {
    if (!focused) setText(node.text)
  }, [node.text, focused])

  function onChange(v) {
    setText(v)
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => db.thoughts.update(node.id, { text: v, updatedAt: Date.now() }), 250)
  }

  async function remove() {
    const copy = await db.thoughts.get(node.id)
    await db.thoughts.delete(node.id)
    toast('Вузол видалено', { label: 'Повернути', run: () => db.thoughts.add(copy) })
  }

  async function toDeadline() {
    const p = parseCapture(text)
    const date = p.kind === 'moment' ? p.date : endOfDay(addDays(new Date(), 1))
    const m = await addMoment({ type: 'deadline', title: p.kind === 'moment' ? p.title : text.trim(), date, allDay: p.kind === 'moment' ? p.allDay : true })
    await db.thoughts.update(node.id, { momentId: m.id })
    if (!chain.momentId) await db.chains.update(chain.id, { momentId: m.id })
    toast(`Дедлайн на ${formatDate(date, { withWeekday: false, allDay: p.allDay ?? true })}`)
  }

  return (
    <Reorder.Item
      as="li"
      value={node.id}
      data-node-id={node.id}
      className={`node ${node.nodeType} ${isDragging ? 'dragging' : ''}`}
      style={{ '--c': meta.color, position: 'relative' }}
      dragListener={false}
      dragControls={controls}
      onDragStart={() => (setIsDragging(true), onDragStart())}
      onDragEnd={() => (setIsDragging(false), onDragEnd())}
      whileDrag={{ scale: 1.02, zIndex: 5 }}
      transition={T.ui}
      initial={isFresh ? { opacity: 0, y: -8 } : false}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
    >
      <div className="rail">
        {!isLast && !dragging && (
          <motion.span
            key={nextId}
            className="seg-line"
            initial={fresh.has(nextId) ? { scaleY: 0 } : false}
            animate={{ scaleY: 1 }}
            transition={T.thread}
          />
        )}
        {!isLast && !dragging && highlight && (
          <motion.span
            className="seg-hl"
            initial={hlDelay != null ? { scaleY: 0 } : false}
            animate={{ scaleY: 1 }}
            transition={{ ...spring(hlDur * 1000, 0), delay: hlDelay || 0 }}
          />
        )}
        <motion.span
          className="ndot"
          initial={isFresh ? { scale: 0 } : false}
          animate={glow ? { scale: [1, 1.35, 1], borderColor: 'var(--accent)' } : { scale: 1 }}
          transition={glow ? { duration: 0.35, delay: glowDelay } : { ...T.thread, delay: isFresh ? 0.25 : 0 }}
        />
      </div>
      <motion.div
        className="ncard"
        initial={isFresh ? { opacity: 0, x: -6 } : false}
        animate={{ opacity: 1, x: 0 }}
        transition={{ ...T.ui, delay: isFresh ? 0.22 : 0 }}
      >
        <div className="ntop">
          <button ref={typeRef} className="ntype" onClick={() => setTypeMenu((v) => !v)}>{meta.label}</button>
          <Menu anchor={typeRef} open={typeMenu} onClose={() => setTypeMenu(false)} align="left">
            <div className="label">Тип вузла</div>
            {NODE_ORDER.map((t) => (
              <button key={t} onClick={() => db.thoughts.update(node.id, { nodeType: t })} style={{ color: NODE_TYPES[t].color }}>
                {NODE_TYPES[t].label}
              </button>
            ))}
          </Menu>
          <div className="nact">
            <button className="iconbtn" onClick={remove} aria-label="Видалити вузол"><IX size={16} /></button>
            <span className="iconbtn grip" onPointerDown={(e) => controls.start(e)} aria-label="Перетягнути"><IGrip size={16} /></span>
          </div>
        </div>
        <textarea
          ref={taRef}
          rows={1}
          value={text}
          placeholder={meta.hint}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false)
            clearTimeout(saveTimer.current)
            db.thoughts.update(node.id, { text, updatedAt: Date.now() })
          }}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              document.querySelector('.typechip.sug')?.click()
            }
          }}
        />
        {node.nodeType === 'action' && text.trim() && (
          <div className="todeadline">
            {linkedMoment ? (
              <button className="linked" onClick={() => set({ momentId: linkedMoment.id })}>
                <IFlag size={14} /> Дедлайн · {formatDate(linkedMoment.date, { withWeekday: false, allDay: linkedMoment.allDay })}
              </button>
            ) : (
              <button className="btn small" onClick={toDeadline}><IFlag size={15} /> Зробити дедлайном</button>
            )}
          </div>
        )}
      </motion.div>
    </Reorder.Item>
  )
}

export function EditorMenu({ chain, nodes }) {
  const ref = useRef()
  const [open, setOpen] = useState(false)
  const [picker, setPicker] = useState(false)
  const moments = useLiveQuery(() => db.moments.where('status').equals('active').sortBy('date'), [])

  async function remove() {
    const snap = { chain: await db.chains.get(chain.id), nodes: await db.thoughts.where('chainId').equals(chain.id).toArray() }
    await deleteChain(chain.id)
    set({ chainId: null })
    toast('Ланцюжок видалено', {
      label: 'Повернути',
      run: async () => {
        await db.chains.add(snap.chain)
        await db.thoughts.bulkAdd(snap.nodes)
      },
    })
  }

  return (
    <>
      <div className="row" style={{ gap: 4 }}>
        <button ref={ref} className="iconbtn" onClick={() => setOpen((v) => !v)} aria-label="Меню ланцюжка"><IMore /></button>
      </div>
      <Menu anchor={ref} open={open && !picker} onClose={() => setOpen(false)}>
        <button onClick={(e) => (e.stopPropagation(), setPicker(true))}><ILink size={16} /> Прив'язати до моменту</button>
        {chain.momentId && <button onClick={() => db.chains.update(chain.id, { momentId: null })}><IX size={16} /> Відв'язати</button>}
        <button className="danger" onClick={remove}><ITrash size={16} /> Видалити ланцюжок</button>
      </Menu>
      <Menu anchor={ref} open={picker} onClose={() => (setPicker(false), setOpen(false))}>
        <div className="label">Вибери момент</div>
        {(moments || []).slice(0, 12).map((m) => (
          <button key={m.id} onClick={() => db.chains.update(chain.id, { momentId: m.id }).then(() => toast('Прив\'язано'))}>
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.title}</span>
            <span style={{ color: 'var(--muted)', fontSize: 12 }}>{formatDate(m.date, { withWeekday: false })}</span>
          </button>
        ))}
        {moments?.length === 0 && <div className="label" style={{ textTransform: 'none' }}>Немає активних моментів</div>}
      </Menu>
    </>
  )
}
