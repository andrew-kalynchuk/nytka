import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getSetting, setSetting } from '../db.js'
import { LEVELS, LENSES, frameQuestion, createCase, lensQuestion, stormHypotheses, chairReply, verdictFor } from '../lib/razbir.js'
import { parseCapture, endOfDay } from '../lib/parse.js'
import { addMoment } from '../db.js'
import { addDays, formatDate } from '../lib/time.js'
import { toast } from '../store.js'
import { IBack, ITrash, IArrowR } from '../ui/Icons.jsx'
import { T, spring } from '../ui/motion.js'

function useAutosize(ref, value, max = 400) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = Math.min(el.scrollHeight, max) + 'px'
  }, [ref, value, max])
}

const STAGE_LABEL = { framing: 'чернетка', framed: 'питання прийнято', lenses: 'п\'ять лінз', storm: 'штурм', chair: 'стілець', verdict: 'вердикт' }

const fmt = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

export function Razbir({ tabs }) {
  const [openId, setOpenId] = useState(null)
  const cases = useLiveQuery(() => db.cases.orderBy('createdAt').toArray(), [])
  if (!cases) return <div className="screen" />
  const open = openId && cases.find((c) => c.id === openId)
  return (
    <div className="screen">
      <AnimatePresence mode="popLayout" initial={false}>
        {open ? (
          <motion.div key={open.id} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={T.screen}>
            <CaseView c={open} n={cases.indexOf(open) + 1} onBack={() => setOpenId(null)} />
          </motion.div>
        ) : (
          <motion.div key="new" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={T.screen}>
            <div className="head">{tabs}</div>
            <NewCase onCreated={setOpenId} />
            {cases.length > 0 && (
              <section className="section">
                <div className="section-title">Справи <span className="n">{cases.length}</span></div>
                <div className="list">
                  {[...cases].reverse().map((c) => (
                    <button key={c.id} className="casecard" data-cursor="відкрити" onClick={() => setOpenId(c.id)}>
                      <span className="cnum">№{cases.indexOf(c) + 1}</span>
                      <span className="cbody">
                        <span className="cq">{c.realQuestion}</span>
                        <span className="corig">{c.question}</span>
                      </span>
                      <span className={`cstage ${c.stage}`}>{STAGE_LABEL[c.stage] || 'питання прийнято'}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function NewCase({ onCreated }) {
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const level = useLiveQuery(() => getSetting('razbirLevel', 3), [])
  const ta = useRef()
  useAutosize(ta, q, 320)

  async function go() {
    const question = q.trim()
    if (!question || busy) return
    setBusy(true)
    setErr(null)
    try {
      const frame = await frameQuestion({ question, level: level ?? 3 })
      const c = await createCase({ question, level: level ?? 3, frame })
      setQ('')
      onCreated(c.id)
    } catch (e) {
      setErr(e.message || 'Не вийшло')
    } finally {
      setBusy(false)
    }
  }

  const lv = LEVELS[level ?? 3]
  return (
    <div className="rz-new">
      <label className="rz-label" htmlFor="rzq">Що мучить?</label>
      <textarea
        id="rzq"
        ref={ta}
        className="rz-input"
        rows={3}
        value={q}
        disabled={busy}
        placeholder="Одне питання або ситуація. Як є, без прикрас: «чому я третій тиждень не можу сісти за англійську»"
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && go()}
      />
      <div className="rz-levels">
        <span className="rz-label small">Жорсткість</span>
        <div className="seg">
          {LEVELS.map((l) => (
            <button key={l.key} className={level === l.key ? 'on' : ''} onClick={() => setSetting('razbirLevel', l.key)} disabled={busy}>
              {level === l.key && <motion.span className="segbg" layoutId="rzlevel" transition={T.ui} />}
              <span>{l.label}</span>
            </button>
          ))}
        </div>
        <span className="rz-hint">{lv?.hint}</span>
      </div>
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn primary" data-cursor="розбір" disabled={!q.trim() || busy} onClick={go}>
          {busy ? <Spinner /> : 'Розібрати'}
        </button>
        {busy && <span className="rz-busy">Відкриваю справу…</span>}
      </div>
      {err && <div className="chaterr" style={{ marginTop: 12 }}>{err}</div>}
    </div>
  )
}

function Spinner() {
  return (
    <span className="spin" aria-label="Зачекай">
      {[0, 1, 2].map((i) => (
        <motion.i key={i} animate={{ y: [0, -4, 0] }} transition={{ ...spring(450, 0.5), repeat: Infinity, repeatDelay: 0.15, delay: i * 0.12 }} />
      ))}
    </span>
  )
}

// поява блоків по черзі — як розкладають матеріали справи
const reveal = (i) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { ...spring(420, 0.15), delay: 0.08 + i * 0.12 },
})

function CaseView({ c, n, onBack }) {
  const [real, setReal] = useState(c.realQuestion)
  const [miss, setMiss] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [round, setRound] = useState(0) // перезапуск анімації після переформулювання
  const realRef = useRef()
  useAutosize(realRef, real)
  const f = c.frame

  useEffect(() => setReal(c.realQuestion), [c.realQuestion])

  const save = (patch) => db.cases.update(c.id, { ...patch, updatedAt: Date.now() })

  async function reframe() {
    setBusy(true)
    setErr(null)
    try {
      const frame = await frameQuestion({ question: c.question, level: c.level, note: note.trim(), previous: real })
      await save({ frame, realQuestion: frame.realQuestion, history: [...(c.history || []), { frame: c.frame, note: note.trim() }] })
      setMiss(false)
      setNote('')
      setRound((r) => r + 1)
    } catch (e) {
      setErr(e.message || 'Не вийшло')
    } finally {
      setBusy(false)
    }
  }

  async function accept() {
    await save({ realQuestion: real.trim() || c.realQuestion, stage: 'framed' })
    toast('Питання прийнято. Далі — п\'ять лінз')
  }

  async function remove() {
    const copy = await db.cases.get(c.id)
    await db.cases.delete(c.id)
    onBack()
    toast('Справу видалено', { label: 'Повернути', run: () => db.cases.add(copy) })
  }

  return (
    <div className="case">
      <div className="ehead">
        <button className="iconbtn" onClick={onBack} aria-label="До справ"><IBack /></button>
        <span className="casehead">Справа №{n} · {fmt.format(c.createdAt)} · {LEVELS[c.level]?.label}</span>
        <button className="iconbtn" onClick={remove} aria-label="Видалити справу"><ITrash size={18} /></button>
      </div>

      <div key={round}>
        <motion.div className="rz-orig" {...reveal(0)}>
          <span className="rz-label small">Ти питав</span>
          <p>{c.question}</p>
        </motion.div>

        <motion.div className="rz-thread" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ ...T.thread, delay: 0.15 }} />

        <motion.div className="rz-real" {...reveal(1)}>
          <span className="rz-label small accent">Насправді питання</span>
          <textarea ref={realRef} rows={1} value={real} onChange={(e) => setReal(e.target.value)} onBlur={() => save({ realQuestion: real })} />
        </motion.div>

        <motion.blockquote className="rz-roast" {...reveal(2)}>{f.roast}</motion.blockquote>

        <div className="rz-grid">
          <motion.div className="rz-card" {...reveal(3)}>
            <span className="rz-label small">Що ти не даєш собі відчути</span>
            <p>{f.avoided}</p>
          </motion.div>
          <motion.div className="rz-card" {...reveal(4)}>
            <span className="rz-label small">Тут і зараз</span>
            <p>{f.hereAndNow}</p>
          </motion.div>
          <motion.div className="rz-card" {...reveal(5)}>
            <span className="rz-label small">Незавершене</span>
            <p>{f.unfinished}</p>
          </motion.div>
        </div>

        <motion.div className="rz-alts" {...reveal(6)}>
          <span className="rz-label small">Або насправді питання в іншому</span>
          <div className="chips" style={{ marginTop: 8 }}>
            {(f.alternatives || []).map((a) => (
              <button key={a} className={`chip ${real === a ? 'on' : ''}`} onClick={() => (setReal(a), save({ realQuestion: a }))}>{a}</button>
            ))}
          </div>
        </motion.div>

        <motion.div {...reveal(7)}>
          {c.stage === 'framing' ? (
            <>
              <div className="row" style={{ marginTop: 18 }}>
                <button className="btn primary" onClick={accept} disabled={busy}>Так, це воно</button>
                <button className="btn" onClick={() => setMiss((v) => !v)} disabled={busy}>Мимо</button>
              </div>
              <AnimatePresence>
                {miss && (
                  <motion.div className="rz-miss" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={T.ui}>
                    <input className="input" placeholder="Чому мимо? (необов'язково)" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && reframe()} disabled={busy} />
                    <button className="btn" onClick={reframe} disabled={busy}>{busy ? <Spinner /> : 'Переформулювати'}</button>
                  </motion.div>
                )}
              </AnimatePresence>
              {err && <div className="chaterr" style={{ marginTop: 12 }}>{err}</div>}
            </>
          ) : (
            <>
              <Lenses c={c} save={save} />
              {c.lenses && <Storm c={c} save={save} />}
              {c.stormDone && <Chair c={c} save={save} />}
              {c.chairDone && <Verdict c={c} save={save} />}
            </>
          )}
        </motion.div>
      </div>
    </div>
  )
}

function Lenses({ c, save }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const L = c.lenses
  const marks = c.lensMarks || {}

  async function run() {
    setBusy(true)
    setErr(null)
    try {
      const lenses = await lensQuestion({ question: c.question, realQuestion: c.realQuestion, frame: c.frame, level: c.level })
      await save({ lenses, lensMarks: {}, stage: 'lenses' })
    } catch (e) {
      setErr(e.message || 'Не вийшло')
    } finally {
      setBusy(false)
    }
  }

  const mark = (k, v) => save({ lensMarks: { ...marks, [k]: marks[k] === v ? null : v } })
  const hits = LENSES.filter((l) => marks[l.key] === 'hit').length

  if (!L) {
    return (
      <div className="lens-start">
        <span className="rz-label small accent">Крок 2</span>
        <p className="lens-start-title">П'ять лінз</p>
        <p className="lens-start-text">Те саме питання очима Перлза, Берна, Канемана, Чалдіні й Франкла. Кожна лінза бачить своє.</p>
        <div className="lens-authors">{LENSES.map((l) => <span key={l.key}><i>{l.roman}</i>{l.author}</span>)}</div>
        <button className="btn primary" onClick={run} disabled={busy} data-cursor="лінзи">
          {busy ? <><Spinner /> Наводжу лінзи…</> : 'Відкрити п\'ять лінз'}
        </button>
        {err && <div className="chaterr" style={{ marginTop: 12 }}>{err}</div>}
      </div>
    )
  }

  return (
    <div className="lenses">
      <span className="rz-label small accent">Крок 2 · п'ять лінз</span>
      {LENSES.map((l, i) => {
        const v = L[l.key]
        if (!v) return null
        return (
          <motion.article
            key={l.key}
            className={`lens ${marks[l.key] || ''}`}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...spring(480, 0.12), delay: 0.1 + i * 0.12 }}
          >
            <header className="lens-head">
              <span className="lens-roman">{l.roman}</span>
              <span className="lens-who">
                <b>{l.author}</b>
                <i>{l.book}</i>
              </span>
            </header>
            <span className="lens-tag"><small>{l.tagLabel}</small>{v.tag}</span>
            <p className="lens-insight">{v.insight}</p>
            <p className="lens-sting">{v.sting}</p>
            <div className="lens-marks">
              <button className={`chip ${marks[l.key] === 'hit' ? 'on' : ''}`} onClick={() => mark(l.key, 'hit')}>Влучило</button>
              <button className={`chip soft ${marks[l.key] === 'miss' ? 'on' : ''}`} onClick={() => mark(l.key, 'miss')}>Мимо</button>
            </div>
          </motion.article>
        )
      })}
      {L.summary && (
        <motion.div className="lens-sum" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>
          <span className="rz-label small">Разом</span>
          <p>{L.summary}</p>
        </motion.div>
      )}
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn small" onClick={run} disabled={busy}>{busy ? <Spinner /> : 'Навести ще раз'}</button>
        <span className="rz-hint">{hits ? `Влучило: ${hits} з 5. Наступний крок — мозковий штурм.` : 'Познач, що влучило, — це піде в мозковий штурм.'}</span>
      </div>
      {err && <div className="chaterr" style={{ marginTop: 12 }}>{err}</div>}
    </div>
  )
}

// ---------- Крок 3: мозковий штурм свайпами ----------
function Storm({ c, save }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const list = c.storm || []
  const marks = c.stormMarks || {}
  const left = list.filter((h) => !marks[h.id])
  const kept = list.filter((h) => marks[h.id] === 'hit')

  async function run() {
    setBusy(true)
    setErr(null)
    try {
      const storm = await stormHypotheses(c)
      await save({ storm, stormMarks: {}, stormDone: false, stage: 'storm' })
    } catch (e) {
      setErr(e.message || 'Не вийшло')
    } finally {
      setBusy(false)
    }
  }
  const mark = (h, v) => save({ stormMarks: { ...marks, [h.id]: v } })

  return (
    <section className="step">
      <StepHead n="3" title="Мозковий штурм" text="Десять гіпотез, чому насправді. Вправо — влучило, вліво — мимо." />
      {!list.length ? (
        <>
          <button className="btn primary" onClick={run} disabled={busy} data-cursor="штурм">{busy ? <><Spinner /> Штурмую…</> : 'Почати штурм'}</button>
          {err && <div className="chaterr" style={{ marginTop: 12 }}>{err}</div>}
        </>
      ) : left.length ? (
        <>
          <div className="storm-count">{list.length - left.length + 1} / {list.length}</div>
          <div className="storm-deck">
            <AnimatePresence initial={false}>
              {left.slice(0, 3).reverse().map((h, i, arr) => (
                <SwipeCard key={h.id} h={h} top={i === arr.length - 1} depth={arr.length - 1 - i} onMark={(v) => mark(h, v)} />
              ))}
            </AnimatePresence>
          </div>
          <div className="storm-btns">
            <button className="btn" onClick={() => mark(left[0], 'miss')}>← Мимо</button>
            <button className="btn primary small" onClick={() => mark(left[0], 'hit')}>Влучило</button>
          </div>
        </>
      ) : (
        <div className="storm-done">
          <span className="rz-label small">Влучило {kept.length} з {list.length}</span>
          {kept.length ? (
            <ul className="storm-kept">{kept.map((h) => <li key={h.id}>{h.text}<i>{h.angle}</i></li>)}</ul>
          ) : (
            <p className="rz-hint">Жодна не влучила. Спробуй ще раз — або чесніше.</p>
          )}
          <div className="row" style={{ marginTop: 12 }}>
            {!c.stormDone && <button className="btn primary small" onClick={() => save({ stormDone: true, stage: 'chair' })}>Далі — стілець</button>}
            <button className="btn small" onClick={run} disabled={busy}>{busy ? <Spinner /> : 'Новий штурм'}</button>
          </div>
        </div>
      )}
    </section>
  )
}

function SwipeCard({ h, top, depth, onMark }) {
  const [gone, setGone] = useState(0)
  return (
    <motion.div
      className={`swipe ${top ? 'top' : ''}`}
      style={{ zIndex: 10 - depth }}
      initial={{ scale: 0.9, y: 30, opacity: 0 }}
      animate={{ scale: 1 - depth * 0.05, y: depth * 12, opacity: 1, rotate: 0 }}
      exit={{ x: gone * 420, rotate: gone * 18, opacity: 0, transition: { duration: 0.32 } }}
      transition={spring(380, 0.2)}
      drag={top ? 'x' : false}
      dragSnapToOrigin
      dragElastic={0.7}
      whileDrag={{ rotate: 0 }}
      onDragEnd={(e, i) => {
        if (i.offset.x > 110 || i.velocity.x > 600) (setGone(1), onMark('hit'))
        else if (i.offset.x < -110 || i.velocity.x < -600) (setGone(-1), onMark('miss'))
      }}
    >
      <span className="swipe-angle">{h.angle}</span>
      <p>{h.text}</p>
      {top && <span className="swipe-hint">← мимо · влучило →</span>}
    </motion.div>
  )
}

// ---------- Крок 4: порожній стілець ----------
const WHO = ['Мені минулому', 'Моїй ліні', 'Моєму страху', 'Тому, хто мене оцінює', 'Мені через 5 років']

function Chair({ c, save }) {
  const chair = c.chair || { who: '', messages: [] }
  const [who, setWho] = useState(chair.who)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const rounds = chair.messages.filter((m) => m.role === 'me').length

  async function send() {
    const t = text.trim()
    if (!t || !who.trim() || busy) return
    const messages = [...chair.messages, { role: 'me', text: t }]
    await save({ chair: { who: who.trim(), messages }, stage: 'chair' })
    setText('')
    setBusy(true)
    setErr(null)
    try {
      const reply = await chairReply(c, who.trim(), messages)
      await save({ chair: { who: who.trim(), messages: [...messages, { role: 'them', text: reply }] } })
    } catch (e) {
      setErr(e.message || 'Не вийшло')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="step">
      <StepHead n="4" title="Порожній стілець" text="Скажи одну фразу тому, з ким цей конфлікт — людині чи частині себе. Почуй відповідь. Три обміни, не більше." />
      {!chair.messages.length && (
        <>
          <div className="chips">
            {WHO.map((w) => <button key={w} className={`chip ${who === w ? 'on' : ''}`} onClick={() => setWho(w)}>{w}</button>)}
          </div>
          <input className="input" style={{ marginTop: 8 }} placeholder="…або свій варіант: кому кажеш?" value={WHO.includes(who) ? '' : who} onChange={(e) => setWho(e.target.value)} />
        </>
      )}
      {chair.messages.length > 0 && (
        <div className="chair-log">
          <span className="chair-who">на стільці: {chair.who}</span>
          {chair.messages.map((m, i) => (
            <motion.p key={i} className={`chair-line ${m.role}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
              <b>{m.role === 'me' ? 'Я' : chair.who}</b>{m.text}
            </motion.p>
          ))}
          {busy && <p className="chair-line them"><b>{chair.who}</b><Spinner /></p>}
        </div>
      )}
      {rounds < 3 && !c.chairDone && (
        <div className="chair-input">
          <textarea className="input" rows={2} placeholder={who ? `Що кажеш: «${who}»?` : 'Спершу обери, кому кажеш'} value={text} disabled={!who.trim() || busy} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), send())} />
          <button className="btn primary small" onClick={send} disabled={!text.trim() || !who.trim() || busy}>Сказати</button>
        </div>
      )}
      {err && <div className="chaterr" style={{ marginTop: 10 }}>{err}</div>}
      {!c.chairDone && (
        <div className="row" style={{ marginTop: 12 }}>
          <button className={`btn small ${rounds ? '' : 'ghost'}`} onClick={() => save({ chairDone: true, stage: 'verdict' })}>{rounds ? 'Досить — до вердикту' : 'Пропустити'}</button>
        </div>
      )}
    </section>
  )
}

// ---------- Крок 5: вердикт ----------
function Verdict({ c, save }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const v = c.verdict

  async function run() {
    setBusy(true)
    setErr(null)
    try {
      const verdict = await verdictFor(c)
      await save({ verdict, stage: 'verdict' })
    } catch (e) {
      setErr(e.message || 'Не вийшло')
    } finally {
      setBusy(false)
    }
  }

  async function toDeadline() {
    const p = parseCapture(`${v.action} ${v.when}`)
    const date = p.kind === 'moment' ? p.date : endOfDay(addDays(new Date(), 1))
    const m = await addMoment({ type: 'deadline', title: v.action, date, allDay: p.kind === 'moment' ? p.allDay : true, importance: 2 })
    await save({ verdictMomentId: m.id })
    toast(`Дія в дедлайнах: ${formatDate(date, { withWeekday: false, allDay: p.allDay ?? true })}`)
  }

  return (
    <section className="step">
      <StepHead n="5" title="Вердикт" text="Усе зібране — в одне рішення і одну дію." />
      {!v ? (
        <>
          <button className="btn primary" onClick={run} disabled={busy} data-cursor="вердикт">{busy ? <><Spinner /> Виношу вердикт…</> : 'Винести вердикт'}</button>
          {err && <div className="chaterr" style={{ marginTop: 12 }}>{err}</div>}
        </>
      ) : (
        <motion.div className="verdict" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={spring(520, 0.12)}>
          <span className="verdict-kicker">Справа закрита · діагноз</span>
          <h3 className="verdict-title">{v.diagnosis}</h3>
          <p className="verdict-text">{v.verdict}</p>
          <div className="verdict-grid">
            <div><span className="rz-label small accent">Зробити</span><p><b>{v.action}</b> — {v.when}</p></div>
            <div><span className="rz-label small">Перестати</span><p>{v.stop}</p></div>
          </div>
          <p className="verdict-mantra">«{v.mantra}»</p>
          <div className="row" style={{ marginTop: 14 }}>
            {c.verdictMomentId ? <span className="gs-deadline">✓ дія вже в дедлайнах</span> : <button className="btn primary small" onClick={toDeadline}>У дедлайни</button>}
            <button className="btn small" onClick={run} disabled={busy}>{busy ? <Spinner /> : 'Переглянути вердикт'}</button>
          </div>
          {err && <div className="chaterr" style={{ marginTop: 12 }}>{err}</div>}
        </motion.div>
      )}
    </section>
  )
}

function StepHead({ n, title, text }) {
  return (
    <div className="step-head">
      <span className="rz-label small accent">Крок {n}</span>
      <p className="step-title">{title}</p>
      <p className="step-text">{text}</p>
    </div>
  )
}
