import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { getSetting, setSetting } from '../db.js'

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
  useEffect(() => {
    if (saved !== undefined && val === null) setVal(saved)
  }, [saved, val])
  return (
    <div className="intent">
      <span className="ed-label">Намір дня</span>
      <input
        className="intent-input"
        value={val ?? ''}
        placeholder="сьогодні я стаю кращим, бо…"
        maxLength={90}
        onChange={(e) => setVal(e.target.value)}
        onBlur={() => setSetting(key, (val || '').trim())}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
    </div>
  )
}

export function EdEmpty({ title, text, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag className="ed-empty" onClick={onClick}>
      <span className="ed-empty-title">{title}</span>
      {text && <span className="ed-empty-text">{text}</span>}
    </Tag>
  )
}
