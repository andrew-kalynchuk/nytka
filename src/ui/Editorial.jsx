import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { getSetting, setSetting } from '../db.js'
import { IArrowR, IPlus } from './Icons.jsx'

// Номер «випуску» = день року
export function issueNo(d = new Date()) {
  const start = new Date(d.getFullYear(), 0, 0)
  return Math.floor((d - start) / 86400000)
}

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`

// Рядок дня: спокій + намір стати кращим (власні формулювання)
const LINES = [
  'Маленькі кроки. Великі зміни.',
  'Спокій — це теж швидкість.',
  'Сьогодні досить одного чесного кроку.',
  'Дисципліна — це турбота про себе завтрашнього.',
  'Не чекай настрою. Він приходить на звук роботи.',
  'Тиша в голові починається із записаної думки.',
  'Ти не відстаєш. Ти на своїй сторінці.',
  'Красиво — це коли зроблено.',
  'Один фокус. Один день. Одна нитка.',
  'Менше шуму — більше тебе.',
  'Звичка сильніша за мотивацію.',
  'Відкладене теж займає місце.',
  'Найкраща версія тебе — це просто наступна дія.',
  'Повільно — теж вперед.',
  'Розплутай одну нитку — решта послабне.',
  'Почни недосконало. Закінчи чесно.',
  'Порядок зовні — тиша всередині.',
  'Сьогодні — чистий аркуш. Пиши акуратно.',
  'Сила — у повторенні, не в пориві.',
  'Ти вже тут. Цього достатньо, щоб почати.',
  'Не все важливе — термінове.',
  'Обери одне й доведи до кінця.',
  'Елегантність — це відмова від зайвого.',
  'Сміливість — це дія попри сумнів.',
  'Важко — значить, ростеш.',
  'Будь спокійним, як план, і впертим, як дедлайн.',
  'Що вимірюєш — те покращуєш.',
  'Відпочинок — частина роботи, а не втеча від неї.',
  'Слухай себе, але не вір кожній відмовці.',
  'Краще на один відсоток. Щодня.',
]
export function lineOfDay(d = new Date()) {
  return LINES[issueNo(d) % LINES.length]
}

// Тонка нитка, що малюється: петля і вузлик
export function ThreadArt({ className = '' }) {
  return (
    <svg className={`thread-art ${className}`} viewBox="0 0 320 220" fill="none" aria-hidden="true">
      <motion.path
        d="M8 196 C 70 196, 92 150, 120 118 S 190 40, 232 62 S 250 150, 196 140 S 168 70, 236 54 S 300 66, 312 18"
        stroke="var(--text)"
        strokeWidth="1.3"
        strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0.2 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 2.2, ease: [0.65, 0, 0.35, 1] }}
      />
      <motion.circle
        cx="312" cy="18" r="5" fill="var(--accent)"
        initial={{ scale: 0 }} animate={{ scale: 1 }}
        transition={{ type: 'spring', visualDuration: 0.4, bounce: 0.5, delay: 2 }}
      />
      <motion.circle
        cx="8" cy="196" r="3" fill="var(--text)"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}
      />
    </svg>
  )
}

// Намір дня — один рядок, зберігається за датою
export function Intention() {
  const key = 'intent:' + dayKey()
  const saved = useLiveQuery(() => getSetting(key, ''), [key])
  const [val, setVal] = useState(null)
  const [focus, setFocus] = useState(false)
  useEffect(() => {
    if (saved !== undefined && val === null) setVal(saved)
  }, [saved, val])
  const filled = !!(val && val.trim())
  return (
    <label className={`intent ${focus ? 'focus' : ''} ${filled ? 'filled' : ''}`}>
      <span className="ed-label">Намір дня</span>
      <span className="intent-box">
        <span className="intent-pen" aria-hidden="true">✎</span>
        <input
          className="intent-input"
          value={val ?? ''}
          placeholder="торкнись і напиши, ким стаєш сьогодні"
          maxLength={90}
          onFocus={() => setFocus(true)}
          onChange={(e) => setVal(e.target.value)}
          onBlur={() => (setFocus(false), setSetting(key, (val || '').trim()))}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      </span>
      <span className="intent-hint">{filled ? 'збережено на сьогодні' : 'один рядок — твій курс на день'}</span>
    </label>
  )
}

// «Зміст випуску» — головні дії великими пунктами
export function Contents({ items }) {
  return (
    <nav className="contents" aria-label="Зміст">
      <span className="ed-label">Зміст випуску</span>
      {items.map((it, i) => (
        <motion.button
          key={it.title}
          className={`toc ${it.primary ? 'primary' : ''}`}
          onClick={it.onClick}
          data-cursor={it.cursor}
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: 'spring', visualDuration: 0.45, bounce: 0.15, delay: 0.15 + i * 0.07 }}
          whileTap={{ scale: 0.98 }}
        >
          <span className="toc-n">{String(i + 1).padStart(2, '0')}</span>
          <span className="toc-body">
            <span className="toc-title">{it.title}{it.badge ? <i className="toc-badge">{it.badge}</i> : null}</span>
            <span className="toc-desc">{it.desc}</span>
          </span>
          <span className="toc-go" aria-hidden="true">{it.primary ? <IPlus size={20} /> : <IArrowR size={18} />}</span>
        </motion.button>
      ))}
    </nav>
  )
}

// Підказка для першого запуску
export function Guide() {
  const seen = useLiveQuery(() => getSetting('guideSeen', false), [])
  if (seen !== false) return null
  const steps = [
    ['＋', 'Записуй одним рядком', '«здати звіт 12 грудня» стане дедлайном, а думка без дати впаде у Вхідні.'],
    ['∞', 'Розплутуй думки', 'Думку з Вхідних перетягни в Ланцюжок: питання → факти → висновок → дія.'],
    ['Я', 'Питай ШІ', 'Розбір бере одне питання і розкладає його по поличках. Жорсткість обираєш сам.'],
  ]
  return (
    <motion.section className="guide" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ type: 'spring', visualDuration: 0.5, bounce: 0.15 }}>
      <div className="guide-head">
        <span className="guide-kicker">Як читати цей випуск</span>
        <span className="guide-title">Три рухи — і ти в темі.</span>
      </div>
      <ol className="guide-steps">
        {steps.map(([g, t, d]) => (
          <li key={t}>
            <span className="guide-glyph">{g}</span>
            <span><b>{t}</b><span>{d}</span></span>
          </li>
        ))}
      </ol>
      <button className="btn guide-ok" onClick={() => setSetting('guideSeen', true)}>Зрозуміло</button>
    </motion.section>
  )
}

export function EdEmpty({ title, text, onClick, cta }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag className={`ed-empty ${onClick ? 'tappable' : ''}`} onClick={onClick}>
      <span className="ed-empty-title">{title}</span>
      {text && <span className="ed-empty-text">{text}</span>}
      {onClick && <span className="ed-cta"><IPlus size={15} /> {cta || 'Записати'}</span>}
    </Tag>
  )
}
