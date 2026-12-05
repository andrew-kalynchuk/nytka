import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Sheet } from './Sheet.jsx'
import { db, MOMENT_TYPES, ensureTags } from '../db.js'
import { set, useStore, openChain, toast } from '../store.js'
import { IChains, ITrash } from './Icons.jsx'

const pad = (n) => String(n).padStart(2, '0')
const toDateInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const toTimeInput = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

export function MomentSheet() {
  const id = useStore((s) => s.momentId)
  const close = () => set({ momentId: null })
  return (
    <Sheet open={!!id} onClose={close} label="Момент">
      {id && <Body id={id} onClose={close} />}
    </Sheet>
  )
}

function Body({ id, onClose }) {
  const m = useLiveQuery(() => db.moments.get(id), [id])
  const tags = useLiveQuery(() => db.tags.toArray(), [])
  const chains = useLiveQuery(() => db.chains.where('momentId').equals(id).toArray(), [id])
  const [f, setF] = useState(null)

  useEffect(() => {
    if (m && !f) {
      const d = new Date(m.date)
      setF({
        title: m.title, type: m.type, description: m.description || '', importance: m.importance || 1,
        date: toDateInput(d), time: m.allDay ? '' : toTimeInput(d), repeat: m.repeat || '',
        tags: '', status: m.status,
      })
    }
  }, [m, f])

  useEffect(() => {
    if (m && f && tags && f.tags === '') {
      const names = (m.tagIds || []).map((t) => tags.find((x) => x.id === t)?.name).filter(Boolean)
      if (names.length) setF((x) => ({ ...x, tags: names.join(', ') }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tags, m])

  if (m === undefined || !f) return <div style={{ height: 300 }} />
  if (m === null) return null
  const up = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e })

  async function save() {
    const [y, mo, d] = f.date.split('-').map(Number)
    const allDay = !f.time
    const [h, mi] = allDay ? [23, 59] : f.time.split(':').map(Number)
    const date = new Date(y, mo - 1, d, h, mi).getTime()
    const tagIds = await ensureTags(f.tags.split(',').map((s) => s.trim().replace(/^#/, '').toLowerCase()).filter(Boolean))
    await db.moments.update(id, {
      title: f.title.trim() || m.title, type: f.type, description: f.description, importance: +f.importance,
      date, allDay, repeat: f.type === 'date' ? f.repeat || null : null, tagIds,
    })
    onClose()
  }

  async function remove() {
    const copy = await db.moments.get(id)
    await db.moments.delete(id)
    await db.chains.where('momentId').equals(id).modify({ momentId: null })
    onClose()
    toast('Момент видалено', { label: 'Повернути', run: () => db.moments.add(copy) })
  }

  return (
    <div>
      <input className="capture-input" value={f.title} onChange={up('title')} onKeyDown={(e) => e.key === 'Enter' && save()} />
      <div className="chips" style={{ marginBottom: 16 }}>
        {Object.entries(MOMENT_TYPES).map(([k, v]) => (
          <button key={k} className={`chip ${f.type === k ? 'on' : ''}`} onClick={() => setF({ ...f, type: k })}>{v.label}</button>
        ))}
      </div>
      <div className="row">
        <label className="field grow"><span>Дата</span><input className="input" type="date" value={f.date} onChange={up('date')} /></label>
        <label className="field grow"><span>Час (порожньо — весь день)</span>
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <input className="input" type="time" value={f.time} onChange={up('time')} />
            {f.time && <button className="btn small ghost" onClick={() => setF({ ...f, time: '' })}>Весь день</button>}
          </div>
        </label>
      </div>
      <div className="row">
        <div className="field grow">
          <span>Важливість</span>
          <div className="seg">
            {[1, 2, 3].map((n) => (
              <button key={n} className={+f.importance === n ? 'on' : ''} onClick={() => setF({ ...f, importance: n })} style={+f.importance === n ? { background: 'var(--surface-3)' } : null}>
                <span>{'●'.repeat(n)}</span>
              </button>
            ))}
          </div>
        </div>
        {f.type === 'date' && (
          <label className="field grow"><span>Повтор</span>
            <select className="input" value={f.repeat} onChange={up('repeat')}>
              <option value="">Не повторювати</option>
              <option value="yearly">Щороку</option>
              <option value="monthly">Щомісяця</option>
            </select>
          </label>
        )}
      </div>
      <label className="field"><span>Опис</span><textarea className="input" value={f.description} onChange={up('description')} placeholder="Деталі, посилання, що важливо пам'ятати" /></label>
      <label className="field"><span>Теги через кому</span><input className="input" value={f.tags} onChange={up('tags')} placeholder="універ, гроші" /></label>
      {chains?.length > 0 && (
        <div className="field">
          <span>Прив'язані ланцюжки</span>
          <div className="row">
            {chains.map((c) => (
              <button key={c.id} className="linked" onClick={() => (onClose(), openChain(c.id))}><IChains size={14} /> {c.title || 'Без назви'}</button>
            ))}
          </div>
        </div>
      )}
      <div className="row" style={{ marginTop: 6 }}>
        <button className="btn danger ghost" onClick={remove}><ITrash size={17} /> Видалити</button>
        <span style={{ flex: 1 }} />
        <button className="btn ghost" onClick={onClose}>Скасувати</button>
        <button className="btn primary" onClick={save}>Зберегти</button>
      </div>
    </div>
  )
}
