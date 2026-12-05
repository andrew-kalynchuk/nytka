import { motion } from 'framer-motion'
import { useRef, useState } from 'react'
import { db, MOMENT_TYPES } from '../db.js'
import { countdown, formatDate, addDays, nextOccurrence, relativeDay, formatTime } from '../lib/time.js'
import { set, toast, useStore, openChain } from '../store.js'
import { IClock, IChains, DrawCheck, typeIcon } from './Icons.jsx'
import { Menu } from './Sheet.jsx'
import { T } from './motion.js'

export async function setDone(m, done) {
  await db.moments.update(m.id, done ? { status: 'done', doneAt: Date.now() } : { status: 'active', doneAt: null })
  if (done) toast('Виконано', { label: 'Скасувати', run: () => db.moments.update(m.id, { status: 'active', doneAt: null }) })
}

async function postpone(m, days) {
  const base = Math.max(m.date, m.allDay ? 0 : Date.now())
  const d = addDays(new Date(m.allDay ? m.date : base), days)
  await db.moments.update(m.id, { date: d.getTime(), status: 'active' })
  toast(`Відкладено на ${formatDate(d, { allDay: m.allDay, withWeekday: false })}`)
}

export function MomentCard({ m, now, tagMap = {}, chainId, showDate = true, compact = false }) {
  const hidden = useStore((s) => s.hidden.has(m.id))
  const moreRef = useRef()
  const [menu, setMenu] = useState(false)
  const done = m.status === 'done'
  const date = nextOccurrence(m, new Date(now))
  const cd = countdown(date, now)
  const isDeadline = m.type === 'deadline'
  const past = !isDeadline && cd.overdue && !done
  const Icon = typeIcon[m.type]
  const rel = relativeDay(date, new Date(now))

  let when = showDate ? (rel ? rel + (m.allDay ? '' : ` · ${formatTime(date)}`) : formatDate(date, { allDay: m.allDay })) : m.allDay ? 'весь день' : formatTime(date)

  return (
    <motion.div
      layout="position"
      transition={T.done}
      className={`mcard ${done ? 'done' : ''}`}
      data-moment-id={m.id}
      style={{ visibility: hidden ? 'hidden' : 'visible' }}
      initial={false}
      animate={{ opacity: done || past ? 0.5 : 1 }}
    >
      {isDeadline && cd.soon && !done && <span className="pulse" />}
      {isDeadline || m.type === 'date' ? (
        <button className={`check ${done ? 'on' : ''}`} onClick={() => setDone(m, !done)} aria-label={done ? 'Повернути' : 'Позначити виконаним'}>
          <DrawCheck on={done} />
        </button>
      ) : (
        <span className="ptype" style={{ width: 28, height: 28, borderRadius: 9 }}><Icon size={15} /></span>
      )}
      <div className="body" onClick={() => set({ momentId: m.id })}>
        <div className="title">{m.title}</div>
        <div className="meta">
          {!compact && <span className="typepill">{MOMENT_TYPES[m.type].label}</span>}
          <span>{when}</span>
          {isDeadline && !done && (
            <span className={`count ${cd.overdue ? 'over' : cd.soon ? 'soon' : ''}`}>
              {cd.overdue ? `прострочено ${cd.text}` : `ще ${cd.text}`}
            </span>
          )}
          {m.importance > 1 && (
            <span className="imp" title={`Важливість ${m.importance}`}>
              {Array.from({ length: m.importance }, (_, i) => <i key={i} />)}
            </span>
          )}
          {(m.tagIds || []).map((t) => tagMap[t] && <span key={t} className="tagchip" style={{ '--c': tagMap[t].color }}>{tagMap[t].name}</span>)}
          {chainId && (
            <span className="chainmark" onClick={(e) => (e.stopPropagation(), openChain(chainId))} title="Відкрити ланцюжок">
              <IChains size={14} /> ланцюжок
            </span>
          )}
        </div>
      </div>
      {isDeadline && !done && (
        <div className="cardactions">
          <button ref={moreRef} className="iconbtn" onClick={() => setMenu((v) => !v)} aria-label="Відкласти"><IClock size={18} /></button>
          <Menu anchor={moreRef} open={menu} onClose={() => setMenu(false)}>
            <div className="label">Відкласти</div>
            <button onClick={() => postpone(m, 1)}>На день</button>
            <button onClick={() => postpone(m, 3)}>На 3 дні</button>
            <button onClick={() => postpone(m, 7)}>На тиждень</button>
          </Menu>
        </div>
      )}
    </motion.div>
  )
}

// HTML-клон картки для польоту (статичний)
export function momentFlyHtml(p) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  return `<div class="mcard" style="height:100%;box-shadow:var(--shadow-lift);border-color:var(--accent)"><span class="check"></span><div class="body"><div class="title">${esc(p.title)}</div><div class="meta"><span class="typepill">${esc(p.typeLabel)}</span><span>${esc(p.when)}</span></div></div></div>`
}
