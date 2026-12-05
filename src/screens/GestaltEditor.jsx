import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { db, uid, addMoment } from '../db.js'
import { set, toast } from '../store.js'
import { STAGES, MECHANISMS, gestaltNudge } from '../lib/gestalt.js'
import { parseCapture, endOfDay } from '../lib/parse.js'
import { formatDate, addDays } from '../lib/time.js'
import { IBack, IFlag, ILink, ISpark } from '../ui/Icons.jsx'
import { EditorMenu } from './ChainEditor.jsx'
import { T, spring } from '../ui/motion.js'

function useAutosize(ref, value, min = 0) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = Math.max(min, el.scrollHeight) + 'px'
  }, [ref, value, min])
}

// Гештальт-розбір: сім етапів циклу контакту по черзі
export function GestaltEditor({ chain, nodes, moment }) {
  const byType = {}
  for (const n of nodes) if (!byType[n.nodeType]) byType[n.nodeType] = n
  const extras = nodes.filter((n) => n.nodeType === 'thought')
  const answers = Object.fromEntries(STAGES.map((s) => [s.key, byType[s.key]?.text || '']))
  const firstOpen = STAGES.findIndex((s) => !answers[s.key].trim())
  const [current, setCurrent] = useState(firstOpen === -1 ? STAGES.length : firstOpen)
  const [title, setTitle] = useState(chain.title || byType.situation?.text || '')
  const [justClosed, setJustClosed] = useState(false)
  const titleRef = useRef()
  useAutosize(titleRef, title)
  const resolved = chain.status === 'resolved'
  const doneCount = STAGES.filter((s) => answers[s.key].trim()).length
  const canClose = !!(answers.conclusion.trim() && answers.action.trim())

  async function saveAnswer(key, text) {
    const existing = byType[key]
    if (existing) await db.thoughts.update(existing.id, { text, updatedAt: Date.now() })
    else if (text.trim()) {
      await db.thoughts.add({ id: uid(), text, nodeType: key, chainId: chain.id, order: STAGES.findIndex((s) => s.key === key), tagIds: [], createdAt: Date.now(), updatedAt: Date.now() })
    }
  }

  async function close() {
    await db.chains.update(chain.id, { status: 'resolved', conclusion: answers.conclusion.trim(), nextAction: answers.action.trim() })
    setJustClosed(true)
    setCurrent(STAGES.length)
    toast('Гештальт закрито')
    setTimeout(() => setJustClosed(false), 1600)
  }

  return (
    <div className="editor gs">
      <motion.div className="ebg" layoutId={`chain-bg-${chain.id}`} transition={T.screen} style={{ borderRadius: 0 }} />
      <div className="ein screen">
        <div className="ehead">
          <button className="iconbtn" onClick={() => set({ chainId: null })} aria-label="Назад"><IBack /></button>
          <span className="gs-progress">
            {resolved ? 'гештальт закрито' : `етап ${Math.min(current + 1, STAGES.length)} / ${STAGES.length}`}
          </span>
          <EditorMenu chain={chain} nodes={nodes} />
        </div>

        <span className="ed-label">Ситуація</span>
        <motion.div layoutId={`chain-title-${chain.id}`} transition={T.screen}>
          <textarea
            ref={titleRef}
            rows={1}
            className="etitle gs-title"
            placeholder="Яка ситуація не відпускає?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => db.chains.update(chain.id, { title })}
          />
        </motion.div>
        {extras.length > 0 && (
          <div className="gs-extras">
            {extras.map((n) => <p key={n.id}>+ {n.text}</p>)}
          </div>
        )}
        {moment && (
          <button className="linked" onClick={() => set({ momentId: moment.id })} style={{ marginTop: 8 }}>
            <ILink size={14} /> {moment.title} · {formatDate(moment.date, { withWeekday: false })}
          </button>
        )}

        {/* шкала циклу */}
        <div className="gs-scale" role="list">
          {STAGES.map((s, i) => (
            <button
              key={s.key}
              role="listitem"
              className={`gs-pip ${answers[s.key].trim() ? 'done' : ''} ${i === current ? 'cur' : ''}`}
              onClick={() => setCurrent(i)}
              aria-label={s.title}
            >
              <i />
              <span>{s.title}</span>
            </button>
          ))}
        </div>

        <ol className="gs-stages">
          {STAGES.map((s, i) => (
            <Stage
              key={s.key}
              s={s}
              i={i}
              active={i === current}
              future={i > current && !answers[s.key].trim()}
              answer={answers[s.key]}
              lit={resolved}
              litDelay={justClosed ? i * 0.09 : null}
              chain={chain}
              situation={title}
              answers={answers}
              node={byType[s.key]}
              onOpen={() => setCurrent(i)}
              onSave={(t) => saveAnswer(s.key, t)}
              onNext={() => setCurrent(i + 1)}
            />
          ))}
        </ol>

        <div className="gs-close">
          {resolved ? (
            <>
              <p className="gs-closed-note">Цикл пройдено. Лишилось зробити дію.</p>
              <button className="btn" onClick={() => db.chains.update(chain.id, { status: 'open' })}>Відкрити знову</button>
            </>
          ) : (
            <>
              <button className="btn primary" disabled={!canClose} onClick={close} data-cursor="закрити">Закрити гештальт</button>
              <span className="req">{canClose ? 'Висновок і дія є — можна закривати.' : `Пройдено ${doneCount} з ${STAGES.length}. Для закриття потрібні «Контакт» і «Завершення».`}</span>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function Stage({ s, i, active, future, answer, lit, litDelay, chain, situation, answers, node, onOpen, onSave, onNext }) {
  const [text, setText] = useState(answer)
  const [nudge, setNudge] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const ref = useRef()
  const timer = useRef()
  useAutosize(ref, text, 72)
  const mechanisms = chain.mechanisms || []

  useEffect(() => {
    if (!active) setText(answer)
  }, [answer, active])
  useEffect(() => {
    if (active) setTimeout(() => ref.current?.focus({ preventScroll: true }), 260)
  }, [active])

  function change(v) {
    setText(v)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => onSave(v), 300)
  }

  function next() {
    clearTimeout(timer.current)
    onSave(text)
    onNext()
  }

  async function ask() {
    setBusy(true)
    setErr(null)
    try {
      const r = await gestaltNudge({ situation, answers: { ...answers, [s.key]: text }, stageIndex: i, mechanisms })
      setNudge(r)
    } catch (e) {
      setErr(e.message || 'Не вийшло')
    } finally {
      setBusy(false)
    }
  }

  const toggleMech = (k) => {
    const next = mechanisms.includes(k) ? mechanisms.filter((x) => x !== k) : [...mechanisms, k]
    db.chains.update(chain.id, { mechanisms: next })
  }

  async function toDeadline() {
    const p = parseCapture(answer)
    const date = p.kind === 'moment' ? p.date : endOfDay(addDays(new Date(), 1))
    const m = await addMoment({ type: 'deadline', title: p.kind === 'moment' ? p.title : answer.trim(), date, allDay: p.kind === 'moment' ? p.allDay : true })
    await db.thoughts.update(node.id, { momentId: m.id })
    if (!chain.momentId) await db.chains.update(chain.id, { momentId: m.id })
    toast(`Дедлайн на ${formatDate(date, { withWeekday: false, allDay: p.allDay ?? true })}`)
  }

  const done = !!answer.trim()

  return (
    <motion.li className={`gs-stage ${active ? 'active' : ''} ${done ? 'done' : ''} ${future ? 'future' : ''} ${lit ? 'lit' : ''}`} layout="position" transition={T.ui}>
      <div className="gs-rail">
        <motion.span
          className="gs-dot"
          initial={false}
          animate={lit && litDelay != null ? { scale: [1, 1.5, 1] } : { scale: 1 }}
          transition={{ duration: 0.4, delay: litDelay || 0 }}
        />
        {i < STAGES.length - 1 && (
          <motion.span
            className="gs-line"
            initial={false}
            animate={{ scaleY: 1 }}
            style={lit ? { background: 'var(--accent)' } : null}
          />
        )}
      </div>
      <div className="gs-body">
        <button className="gs-head" onClick={onOpen}>
          <span className="gs-n">{String(i + 1).padStart(2, '0')}</span>
          <span className="gs-t">{s.title}</span>
          {done && !active && <span className="gs-check">✓</span>}
        </button>

        <AnimatePresence initial={false}>
          {active ? (
            <motion.div key="open" className="gs-open" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={spring(380, 0.08)}>
              <p className="gs-q">{s.q}</p>
              <p className="gs-hint">{s.hint}</p>
              <span className="gs-book">{s.book}</span>

              {s.mechanisms && (
                <div className="gs-mechs">
                  {MECHANISMS.map((m) => (
                    <button key={m.key} className={`gs-mech ${mechanisms.includes(m.key) ? 'on' : ''}`} onClick={() => toggleMech(m.key)}>
                      <b>{m.name}</b>
                      <span>{m.short}</span>
                      <i>{m.marker}</i>
                    </button>
                  ))}
                </div>
              )}

              <textarea ref={ref} className="gs-input" rows={2} value={text} placeholder="Пиши як є…" onChange={(e) => change(e.target.value)} />

              <AnimatePresence>
                {nudge && (
                  <motion.div className="gs-nudge" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={T.ui}>
                    <p className="gs-mirror">{nudge.mirror}</p>
                    <p className="gs-follow">{nudge.question}</p>
                    {s.mechanisms && nudge.mechanisms?.length > 0 && (
                      <p className="gs-found">
                        Схоже на: {nudge.mechanisms.map((k) => MECHANISMS.find((m) => m.key === k)?.name).filter(Boolean).join(', ')}.
                        {nudge.why ? ` ${nudge.why}` : ''}
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
              {err && <div className="chaterr" style={{ marginTop: 10 }}>{err}</div>}

              <div className="gs-actions">
                <button className="btn primary small" onClick={next}>{i === STAGES.length - 1 ? 'Готово' : 'Далі'}</button>
                <button className="btn small" onClick={ask} disabled={busy}>
                  <ISpark size={15} /> {busy ? 'Дивлюсь…' : 'Дзеркало ШІ'}
                </button>
                {!done && i < STAGES.length - 1 && <button className="btn ghost small" onClick={onNext}>Пропустити</button>}
              </div>
            </motion.div>
          ) : done ? (
            <motion.p key="ans" className="gs-answer" onClick={onOpen} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {answer}
            </motion.p>
          ) : null}
        </AnimatePresence>

        {s.key === 'action' && done && !active && node && (
          node.momentId ? (
            <span className="gs-deadline"><IFlag size={14} /> уже в дедлайнах</span>
          ) : (
            <button className="btn small" style={{ marginTop: 8 }} onClick={toDeadline}><IFlag size={15} /> Зробити дедлайном</button>
          )
        )}
      </div>
    </motion.li>
  )
}
