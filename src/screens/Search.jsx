import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, MOMENT_TYPES, NODE_TYPES } from '../db.js'
import { set, go, openChain } from '../store.js'
import { formatDate } from '../lib/time.js'
import { ISearch, IX } from '../ui/Icons.jsx'
import { T } from '../ui/motion.js'

function Hl({ text, q }) {
  if (!q) return text
  const i = text.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return text
  const start = Math.max(0, i - 30)
  return (
    <>
      {start > 0 && '…'}
      {text.slice(start, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  )
}

export function Search() {
  const [q, setQ] = useState('')
  const ref = useRef()
  useEffect(() => ref.current?.focus(), [])
  const data = useLiveQuery(async () => ({
    moments: await db.moments.toArray(),
    thoughts: await db.thoughts.toArray(),
    chains: await db.chains.toArray(),
    tags: await db.tags.toArray(),
  }), [])

  const results = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/^#/, '')
    if (!s || !data) return []
    const has = (t) => (t || '').toLowerCase().includes(s)
    const tagIds = new Set(data.tags.filter((t) => has(t.name)).map((t) => t.id))
    const byTag = (x) => (x.tagIds || []).some((t) => tagIds.has(t))
    const chainTitle = Object.fromEntries(data.chains.map((c) => [c.id, c.title]))
    const out = []
    for (const t of data.tags) if (has(t.name)) out.push({ kind: 'Тег', key: 't' + t.id, text: '#' + t.name, color: t.color, run: () => go('timeline') })
    for (const m of data.moments) if (has(m.title) || has(m.description) || byTag(m))
      out.push({ kind: MOMENT_TYPES[m.type].label, key: 'm' + m.id, text: has(m.title) || !has(m.description) ? m.title : m.description, meta: formatDate(m.date, { withWeekday: false }), run: () => set({ momentId: m.id }) })
    for (const c of data.chains) if (has(c.title) || has(c.conclusion))
      out.push({ kind: 'Ланцюжок', key: 'c' + c.id, text: has(c.title) ? c.title : c.conclusion, run: () => openChain(c.id) })
    for (const t of data.thoughts) if (has(t.text) || byTag(t))
      out.push({
        kind: t.chainId ? NODE_TYPES[t.nodeType]?.label || 'Думка' : 'Вхідні',
        key: 'n' + t.id,
        text: t.text,
        meta: t.chainId ? chainTitle[t.chainId] : null,
        run: () => (t.chainId ? openChain(t.chainId) : go('inbox')),
      })
    return out.slice(0, 60)
  }, [q, data])

  return (
    <div className="screen">
      <div className="head"><h1>Пошук</h1></div>
      <p className="dek">Знайдеться все, що записано.</p>
      <label className="searchbox">
        <ISearch />
        <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Моменти, думки, теги" enterKeyHint="search" />
        {q && <button className="iconbtn" style={{ width: 28, height: 28 }} onClick={() => setQ('')} aria-label="Очистити"><IX size={16} /></button>}
      </label>
      <div className="list" style={{ marginTop: 14 }}>
        {results.map((r, i) => (
          <motion.button key={r.key} className="sres" onClick={r.run} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ ...T.ui, delay: Math.min(i, 10) * 0.015 }}>
            <span className="sk">{r.kind}</span>
            <span className="st"><Hl text={r.text || ''} q={q.trim().replace(/^#/, '')} /></span>
            {r.meta && <span style={{ color: 'var(--muted)', fontSize: 12, flexShrink: 0, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.meta}</span>}
          </motion.button>
        ))}
        {q.trim() && results.length === 0 && <div className="empty">Нічого не знайдено</div>}
      </div>
    </div>
  )
}
