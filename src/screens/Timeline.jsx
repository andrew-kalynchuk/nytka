import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, MOMENT_TYPES } from '../db.js'
import { useNow } from '../store.js'
import { startOfDay, addDays, isSameDay, monthTitle, relativeDay } from '../lib/time.js'
import { MomentCard } from '../ui/MomentCard.jsx'
import { useTagMap, useChainByMoment } from '../hooks.js'
import { IChevL, IChevR } from '../ui/Icons.jsx'
import { T } from '../ui/motion.js'
import { EdEmpty } from '../ui/Editorial.jsx'

const RANGES = [['week', 'Тиждень'], ['month', 'Місяць'], ['year', 'Рік']]
const fmtDay = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long' })
const fmtWd = new Intl.DateTimeFormat('uk-UA', { weekday: 'short' })
const fmtShort = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short' })

function periodBounds(range, offset, now) {
  const d = new Date(now)
  if (range === 'week') {
    const wd = (d.getDay() + 6) % 7 // понеділок = 0
    const start = addDays(startOfDay(d), -wd + offset * 7)
    return [start, addDays(start, 7)]
  }
  if (range === 'month') {
    const start = new Date(d.getFullYear(), d.getMonth() + offset, 1)
    return [start, new Date(d.getFullYear(), d.getMonth() + offset + 1, 1)]
  }
  const start = new Date(d.getFullYear() + offset, 0, 1)
  return [start, new Date(d.getFullYear() + offset + 1, 0, 1)]
}

function periodLabel(range, [start, end]) {
  if (range === 'week') return `${fmtShort.format(start)} – ${fmtShort.format(addDays(end, -1))}`.replace(/\./g, '')
  if (range === 'month') return monthTitle(start)
  return String(start.getFullYear())
}

// розгорнути повторювані дати в межах періоду
function occurrences(m, start, end) {
  const base = new Date(m.date)
  if (!m.repeat) return base >= start && base < end ? [base] : []
  const out = []
  const d = new Date(base)
  let guard = 0
  while (d < end && guard++ < 500) {
    if (d >= start) out.push(new Date(d))
    if (m.repeat === 'yearly') d.setFullYear(d.getFullYear() + 1)
    else d.setMonth(d.getMonth() + 1)
  }
  return out
}

export function Timeline() {
  const now = useNow()
  const [range, setRange] = useState('month')
  const [offset, setOffset] = useState(0)
  const [types, setTypes] = useState(new Set()) // порожньо = всі
  const [tag, setTag] = useState(null)
  const tagMap = useTagMap()
  const chainBy = useChainByMoment()
  const moments = useLiveQuery(() => db.moments.toArray(), [])
  const bounds = useMemo(() => periodBounds(range, offset, now), [range, offset, now])
  const [start, end] = bounds

  const days = useMemo(() => {
    if (!moments) return []
    const map = new Map()
    for (const m of moments) {
      if (types.size && !types.has(m.type)) continue
      if (tag && !(m.tagIds || []).includes(tag)) continue
      for (const d of occurrences(m, start, end)) {
        const k = startOfDay(d).getTime()
        if (!map.has(k)) map.set(k, [])
        map.get(k).push({ m, d })
      }
    }
    // тиждень — показуємо всі 7 днів
    if (range === 'week') for (let i = 0; i < 7; i++) { const k = addDays(start, i).getTime(); if (!map.has(k)) map.set(k, []) }
    return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([k, items]) => ({ day: new Date(k), items: items.sort((a, b) => a.d - b.d) }))
  }, [moments, types, tag, start, end, range])

  const usedTags = useMemo(() => {
    const s = new Set()
    for (const m of moments || []) for (const t of m.tagIds || []) s.add(t)
    return [...s].map((id) => tagMap[id]).filter(Boolean)
  }, [moments, tagMap])

  const today = startOfDay(now).getTime()
  const nowInRange = now >= start && now < end
  const toggleType = (t) => setTypes((s) => { const n = new Set(s); n.has(t) ? n.delete(t) : n.add(t); return n })

  let lastMonth = null
  let nowShown = false

  return (
    <div className="screen">
      <div className="head"><h1>Таймлайн</h1></div>
      <p className="dek">Час, розкладений по поличках.</p>
      <div className="tl-controls">
        <div className="seg">
          {RANGES.map(([k, l]) => (
            <button key={k} className={range === k ? 'on' : ''} onClick={() => (setRange(k), setOffset(0))}>
              {range === k && <motion.span className="segbg" layoutId="rangebg" transition={T.ui} />}
              <span>{l}</span>
            </button>
          ))}
        </div>
        <div className="period">
          <button className="iconbtn" onClick={() => setOffset((o) => o - 1)} aria-label="Назад"><IChevL /></button>
          <button className="ptxt" onClick={() => setOffset(0)} title="До сьогодні">{periodLabel(range, bounds)}</button>
          <button className="iconbtn" onClick={() => setOffset((o) => o + 1)} aria-label="Вперед"><IChevR /></button>
        </div>
      </div>
      <div className="chips" style={{ marginTop: 0, marginBottom: 18 }}>
        {Object.entries(MOMENT_TYPES).map(([k, v]) => (
          <button key={k} className={`chip soft ${types.has(k) ? 'on' : ''}`} onClick={() => toggleType(k)}>{v.label}</button>
        ))}
        {usedTags.map((t) => (
          <button key={t.id} className={`chip soft ${tag === t.id ? 'on' : ''}`} onClick={() => setTag(tag === t.id ? null : t.id)}>
            <span className="tagchip" style={{ '--c': t.color }}>{t.name}</span>
          </button>
        ))}
      </div>

      {range === 'month' && <MiniMonth start={start} days={days} today={today} />}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={`${range}-${offset}`}
          className="tl"
          initial={{ opacity: 0, y: offset >= 0 ? 12 : -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={T.screen}
        >
          {days.filter((x) => x.items.length).length === 0 && (
            <div style={{ marginLeft: -26 }}>
              <EdEmpty title="Чисті сторінки." text="У цьому періоді нічого не записано. Можна вписати перше, що важливо." />
            </div>
          )}
          {days.map(({ day, items }) => {
            const k = day.getTime()
            const nodes = []
            if (range === 'year' && day.getMonth() !== lastMonth) {
              lastMonth = day.getMonth()
              nodes.push(<div key={'m' + k} className="tl-month">{monthTitle(day).replace(/ \d+$/, '')}</div>)
            }
            if (nowInRange && !nowShown && k > today) {
              nowShown = true
              nodes.push(<div key="now" className="nowline"><span>ЗАРАЗ</span></div>)
            }
            const rel = relativeDay(day, new Date(now))
            nodes.push(
              <div key={k} className={`tl-day ${k === today ? 'today' : ''} ${items.length ? '' : 'empty'} ${k < today ? 'past' : ''}`}>
                <span className="dot" />
                <div className="dlabel">
                  <span>{fmtDay.format(day)}</span>
                  <span style={{ fontWeight: 500 }}>{fmtWd.format(day)}</span>
                  {rel && <span className="rel">{rel}</span>}
                </div>
                {items.length > 0 && (
                  <div className="list">
                    {items.map(({ m }) => <MomentCard key={m.id} m={m} now={now} tagMap={tagMap} chainId={chainBy[m.id]} showDate={false} />)}
                  </div>
                )}
              </div>,
            )
            return nodes
          })}
          {nowInRange && !nowShown && !days.some((d) => d.day.getTime() === today) && <div className="nowline"><span>ЗАРАЗ</span></div>}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

const WD = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'нд']
function MiniMonth({ start, days, today }) {
  const busy = new Map(days.filter((d) => d.items.length).map((d) => [d.day.getTime(), d.items]))
  const lead = (start.getDay() + 6) % 7
  const count = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate()
  const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => new Date(start.getFullYear(), start.getMonth(), i + 1))]
  return (
    <div className="minimonth">
      {WD.map((w) => <span key={w} className="mm-wd">{w}</span>)}
      {cells.map((d, i) => {
        if (!d) return <span key={'e' + i} />
        const k = d.getTime()
        const items = busy.get(k)
        const hasDl = items?.some(({ m }) => m.type === 'deadline' && m.status === 'active')
        return (
          <span key={k} className={`mm-day ${k === today ? 'today' : ''} ${k < today ? 'past' : ''} ${items ? 'busy' : ''}`} title={items ? items.map(({ m }) => m.title).join(', ') : ''}>
            {d.getDate()}
            {items && <i className={hasDl ? 'dl' : ''} />}
          </span>
        )
      })}
    </div>
  )
}
