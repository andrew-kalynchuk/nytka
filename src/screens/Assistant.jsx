import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, uid, addThought, getSetting, setSetting } from '../db.js'
import { streamChat, renderMarkdown } from '../lib/ai.js'
import { toast } from '../store.js'
import { ISpark, ISend, IStop, IInbox, ICopy, ITrash } from '../ui/Icons.jsx'
import { T } from '../ui/motion.js'
import { Razbir } from './Razbir.jsx'

const STARTERS = [
  'Що в мене горить цього тижня?',
  'Допоможи розбити задачу на кроки',
  'Що приготувати швидко й дешево?',
  'Поясни простими словами:',
]

export function Assistant() {
  const key = useLiveQuery(() => getSetting('aiKey', ''), [])
  const mode = useLiveQuery(() => getSetting('aiMode', 'razbir'), [])
  if (key === undefined || mode === undefined) return <div className="screen" />
  if (!key) return <KeySetup />
  const tabs = <ModeTabs mode={mode} />
  return mode === 'chat' ? <Chat tabs={tabs} /> : <Razbir tabs={tabs} />
}

function ModeTabs({ mode }) {
  return (
    <div className="seg modetabs" role="tablist">
      {[['razbir', 'Розбір'], ['chat', 'Чат']].map(([k, l]) => (
        <button key={k} role="tab" aria-selected={mode === k} className={mode === k ? 'on' : ''} onClick={() => setSetting('aiMode', k)}>
          {mode === k && <motion.span className="segbg" layoutId="aimode" transition={T.ui} />}
          <span>{l}</span>
        </button>
      ))}
    </div>
  )
}

function KeySetup() {
  const [val, setVal] = useState('')
  async function save() {
    const k = val.trim()
    if (k.length < 20) return toast('Схоже, ключ неповний')
    await setSetting('aiKey', k)
    toast('Ключ збережено на цьому пристрої')
  }
  return (
    <div className="screen">
      <div className="head"><h1>ШІ</h1></div>
      <div className="aisetup">
        <span className="aiorb"><ISpark size={22} /></span>
        <h3>Підключи Gemini</h3>
        <p>Асистент працює через твій особистий ключ Google Gemini API. Безкоштовного ліміту вистачає на звичайні питання.</p>
        <ol>
          <li>Відкрий <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">aistudio.google.com/apikey</a> і увійди в Google-акаунт.</li>
          <li>Натисни «Create API key» і скопіюй ключ.</li>
          <li>Встав його сюди.</li>
        </ol>
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <input className="input" type="password" autoComplete="off" placeholder="AIza…" value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
          <button className="btn primary" onClick={save}>Зберегти</button>
        </div>
        <p className="fine">Ключ зберігається лише в цьому браузері й не потрапляє в експорт. Питання й, якщо ввімкнено, короткий зріз твоїх дедлайнів ідуть у Google для відповіді.</p>
      </div>
    </div>
  )
}

function Chat({ tabs }) {
  const messages = useLiveQuery(() => db.messages.orderBy('createdAt').toArray(), [])
  const withContext = useLiveQuery(() => getSetting('aiContext', true), [])
  const [text, setText] = useState('')
  const [live, setLive] = useState(null) // { text } поки йде відповідь
  const [error, setError] = useState(null)
  const abortRef = useRef(null)
  const endRef = useRef()
  const taRef = useRef()

  useLayoutEffect(() => {
    const el = taRef.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = Math.min(el.scrollHeight, 180) + 'px'
  }, [text])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages?.length, live?.text, error])

  useEffect(() => () => abortRef.current?.abort(), [])

  async function send(raw = text) {
    const q = raw.trim()
    if (!q || live) return
    setText('')
    setError(null)
    const userMsg = { id: uid(), role: 'user', text: q, createdAt: Date.now() }
    await db.messages.add(userMsg)
    const history = [...(messages || []).filter((m) => !m.error), userMsg]
    await ask(history)
  }

  async function ask(history) {
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setLive({ text: '' })
    try {
      const { text: answer } = await streamChat(history, {
        signal: ctrl.signal,
        withContext: withContext !== false,
        onDelta: (t) => setLive({ text: t }),
      })
      await db.messages.add({ id: uid(), role: 'model', text: answer || '…', createdAt: Date.now() })
    } catch (e) {
      if (e.name === 'AbortError') {
        const partial = liveRef.current
        if (partial) await db.messages.add({ id: uid(), role: 'model', text: partial + ' …', createdAt: Date.now() })
      } else {
        setError(e.message || 'Щось пішло не так')
      }
    } finally {
      setLive(null)
      abortRef.current = null
    }
  }

  // актуальний текст для зупинки
  const liveRef = useRef('')
  liveRef.current = live?.text || ''

  async function retry() {
    setError(null)
    await ask((messages || []).filter((m) => !m.error))
  }

  async function clear() {
    const all = await db.messages.toArray()
    await db.messages.clear()
    toast('Чат очищено', { label: 'Повернути', run: () => db.messages.bulkAdd(all) })
  }

  if (!messages) return <div className="screen" />
  const empty = messages.length === 0 && !live

  return (
    <div className="screen chatscreen">
      <div className="head">
        {tabs}
        <div className="row" style={{ gap: 6 }}>
          <button className={`chip soft ${withContext !== false ? 'on' : ''}`} onClick={() => setSetting('aiContext', withContext === false)} title="Чи бачить асистент твої дедлайни, ланцюжки й Вхідні">
            {withContext !== false ? 'Бачить мої записи' : 'Без моїх записів'}
          </button>
          {messages.length > 0 && <button className="iconbtn" onClick={clear} aria-label="Очистити чат"><ITrash size={18} /></button>}
        </div>
      </div>

      <div className="chat">
        {empty && (
          <div className="chatempty">
            <span className="aiorb"><ISpark size={22} /></span>
            <p>Питай про що завгодно: від «що в мене горить» до «як зварити гречку». Відповіді короткі й по суті.</p>
            <div className="chips" style={{ justifyContent: 'center' }}>
              {STARTERS.map((s) => (
                <button key={s} className="chip" onClick={() => (s.endsWith(':') ? (setText(s + ' '), taRef.current?.focus()) : send(s))}>{s}</button>
              ))}
            </div>
          </div>
        )}
        <AnimatePresence initial={false}>
          {messages.map((m) => <Bubble key={m.id} m={m} />)}
        </AnimatePresence>
        {live && (
          <motion.div className="msg model" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={T.ui}>
            {live.text ? <div className="md" dangerouslySetInnerHTML={{ __html: renderMarkdown(live.text) }} /> : <Typing />}
          </motion.div>
        )}
        {error && (
          <motion.div className="chaterr" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <span>{error}</span>
            <button className="btn small" onClick={retry}>Ще раз</button>
          </motion.div>
        )}
        <div ref={endRef} style={{ height: 1 }} />
      </div>

      <div className="composer">
        <textarea
          ref={taRef}
          rows={1}
          value={text}
          placeholder="Напиши питання…"
          enterKeyHint="send"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send()
            }
          }}
        />
        {live ? (
          <button className="sendbtn stop" onClick={() => abortRef.current?.abort()} aria-label="Зупинити"><IStop size={18} /></button>
        ) : (
          <button className="sendbtn" disabled={!text.trim()} onClick={() => send()} aria-label="Надіслати"><ISend size={18} /></button>
        )}
      </div>
    </div>
  )
}

function Bubble({ m }) {
  async function toInbox() {
    await addThought({ text: m.text })
    toast('Збережено у Вхідні')
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(m.text)
      toast('Скопійовано')
    } catch {
      toast('Не вдалося скопіювати')
    }
  }
  return (
    <motion.div className={`msg ${m.role}`} layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={T.ui}>
      {m.role === 'user' ? <div className="ut">{m.text}</div> : <div className="md" dangerouslySetInnerHTML={{ __html: renderMarkdown(m.text) }} />}
      {m.role === 'model' && (
        <div className="msgact">
          <button onClick={toInbox}><IInbox size={14} /> У Вхідні</button>
          <button onClick={copy}><ICopy size={14} /> Копіювати</button>
        </div>
      )}
    </motion.div>
  )
}

function Typing() {
  return (
    <span className="typing" aria-label="Пише">
      {[0, 1, 2].map((i) => (
        <motion.i key={i} animate={{ opacity: [0.25, 1, 0.25] }} transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.18, ease: 'easeInOut' }} />
      ))}
    </span>
  )
}
