import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Sheet } from './Sheet.jsx'
import { parseCapture, endOfDay } from '../lib/parse.js'
import { addMoment, addThought, ensureTags, MOMENT_TYPES, uid } from '../db.js'
import { formatDate, countdown, relativeDay, formatTime } from '../lib/time.js'
import { set, useStore, get } from '../store.js'
import { typeIcon, IArrowR } from './Icons.jsx'
import { fly } from './Fly.jsx'
import { momentFlyHtml } from './MomentCard.jsx'
import { T } from './motion.js'

const KINDS = [
  ['auto', 'Авто'],
  ['deadline', 'Дедлайн'],
  ['date', 'Дата'],
  ['event', 'Подія'],
  ['thought', 'Думка'],
]

export function QuickCapture() {
  const open = useStore((s) => s.captureOpen)
  const initial = useStore((s) => s.captureText)
  const close = () => set({ captureOpen: false, captureText: '' })
  return (
    <Sheet open={open} onClose={close} label="Швидкий запис">
      {open && <CaptureBody initial={initial} onDone={close} />}
    </Sheet>
  )
}

function CaptureBody({ initial, onDone }) {
  const [text, setText] = useState(initial || '')
  const [kind, setKind] = useState('auto')
  const inputRef = useRef()
  const previewRef = useRef()

  useEffect(() => {
    // фокус одразу (на iOS — лише синхронно з жестом, тому ще й autoFocus)
    inputRef.current?.focus()
  }, [])

  const parsed = useMemo(() => parseCapture(text), [text])
  const now = new Date()

  // фінальний результат з урахуванням ручного вибору типу
  const result = useMemo(() => {
    if (kind === 'thought') return { ...parsed, kind: 'thought', title: text.trim() ? parsed.kind === 'thought' ? parsed.title : text.replace(/(^|\s)#[\p{L}\p{N}_-]+/gu, '').trim() : '' }
    if (kind === 'auto') return parsed
    // примусовий момент без дати → на кінець сьогодні
    if (parsed.kind === 'thought') return { ...parsed, kind: 'moment', type: kind, date: endOfDay(now), allDay: true }
    return { ...parsed, type: kind }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsed, kind, text])

  const empty = !text.trim()

  async function save() {
    if (empty) return
    const id = uid()
    const tagIds = await ensureTags(result.tags)
    const fromEl = previewRef.current
    const html = fromEl?.outerHTML
    const screen = get().screen
    if (result.kind === 'thought') {
      await addThought({ id, text: result.title || text.trim(), tagIds })
      onDone()
      fly({ id, fromEl, html, targetSelector: screen === 'inbox' ? `[data-thought-id="${id}"]` : null, navKey: 'inbox' })
    } else {
      await addMoment({ id, type: result.type, title: result.title, date: result.date, allDay: result.allDay, importance: result.importance, repeat: result.repeat, tagIds })
      onDone()
      const flyHtml = momentFlyHtml({ title: result.title, typeLabel: MOMENT_TYPES[result.type].label, when: whenText(result, now) })
      fly({ id, fromEl, html: flyHtml, targetSelector: `[data-moment-id="${id}"]`, navKey: 'timeline' })
    }
  }

  const Icon = typeIcon[result.kind === 'thought' ? 'thought' : result.type]

  return (
    <div>
      <input
        ref={inputRef}
        autoFocus
        className="capture-input"
        placeholder="Що запам'ятати або обдумати?"
        value={text}
        enterKeyHint="done"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            save()
          }
        }}
      />
      <div className="preview" ref={previewRef} style={{ opacity: empty ? 0.45 : 1 }}>
        <span className="ptype"><Icon size={17} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={result.kind + result.type} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={T.ui}>
              <div className="ptitle">{empty ? 'Напиши з датою — буде момент, без дати — думка' : result.title || text}</div>
              {!empty && (
                <div className="pmeta">
                  {result.kind === 'thought' ? (
                    <>Думка <IArrowR size={12} style={{ verticalAlign: -1 }} /> у Вхідні</>
                  ) : (
                    <>
                      {MOMENT_TYPES[result.type].label} · {whenText(result, now)}
                      {result.type === 'deadline' && !countdown(result.date).overdue && <> · <b>через {countdown(result.date).text}</b></>}
                      {result.repeat === 'yearly' && ' · щороку'}
                    </>
                  )}
                  {result.importance > 1 && ` · ${'!'.repeat(result.importance)}`}
                  {result.tags?.length > 0 && ` · ${result.tags.map((t) => '#' + t).join(' ')}`}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <div className="chips">
        {KINDS.map(([k, label]) => (
          <button key={k} className={`chip ${k === 'auto' ? 'soft' : ''} ${kind === k ? 'on' : ''}`} onClick={() => (setKind(k), inputRef.current?.focus())}>
            {label}
          </button>
        ))}
        <button className="btn primary small" style={{ marginLeft: 'auto' }} disabled={empty} onClick={save}>Зберегти</button>
      </div>
      <div className="hintline">
        <span>«завтра о 10», «15 грудня», «через тиждень», «25.12»</span>
        <span>! !! !!! — важливість</span>
        <span>#тег</span>
      </div>
    </div>
  )
}

function whenText(r, now) {
  const rel = relativeDay(r.date, now)
  if (rel) return rel + (r.allDay ? '' : ` о ${formatTime(r.date)}`)
  return formatDate(r.date, { allDay: r.allDay })
}
