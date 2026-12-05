import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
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

// ---------- Передбачення дня ----------
// «Світлі» — коли все йде; «підйомні» — коли треба встати й зробити
const BRIGHT = [
  'Сьогодні одна дрібна дія відчинить двері, яких ти навіть не помічав.',
  'Хтось сьогодні помітить твою силу раніше, ніж ти сам.',
  'День сприятливий для чесної розмови — і вона пройде легше, ніж ти думаєш.',
  'Те, що ти довго відкладав, сьогодні піддасться з першої спроби.',
  'Твоє спокійне «ні» сьогодні збереже тобі вечір.',
  'Випадкова думка після обіду виявиться ідеєю. Запиши її.',
  'Вийде більше, ніж плануєш, якщо почнеш раніше, ніж хочеш.',
  'Тебе чекає маленька перемога. Не пропусти момент її відсвяткувати.',
  'Енергії сьогодні вистачить на одну велику справу. Обери її до обіду.',
  'Хтось поруч потребує твоєї підтримки — і поверне її сторицею.',
  'Сьогодні ти ближчий до мети, ніж здається з ліжка.',
  'Те, що здавалося хаосом, сьогодні складеться в систему.',
  'Твій смак сьогодні безпомилковий — довіряй своєму оку.',
  'Одна розмова сьогодні може змінити напрямок. Не відмовляйся від неї.',
  'Сьогодні пощастить у тому, до чого ти підготувався.',
  'Найкраща інвестиція дня — година, вкладена в себе.',
  'Хороші новини прийдуть звідти, звідки не чекаєш.',
  'Сьогодні легко вчиться. Одна нова навичка — і ти вже інший.',
  'Твоє слово сьогодні має вагу. Скажи те, що давно хотів.',
  'Вечір буде спокійним, якщо ранок буде чесним.',
]
const LIFT = [
  'Ліжко не дасть тобі нічого, крім ще одного такого самого дня. Встань.',
  'Ніхто не прийде й не зробить це за тебе. І це добра новина: усе в твоїх руках.',
  'Мотивація не прийде. Прийде дедлайн. Обери, хто з них буде першим.',
  'Ти вже достатньо думав. Сьогодні — день дії, навіть кривої.',
  'Відкладене не зникає. Воно росте. Зроби найменший шматок зараз.',
  'Почни з п\'яти хвилин. Решту зробить інерція.',
  'Ти сильніший за свій настрій. Доведи це одним пунктом.',
  'Завтрашній ти або подякує, або дорікне сьогоднішньому. Вибір за тобою.',
  'Втома — не вирок. Холодна вода, вікно навстіж — і перший крок.',
  'Тиждень без перемог — не причина здатися, а причина почати саме сьогодні.',
  'Найважча — перша хвилина. Друга вже твоя.',
  'Ти не лінивий. Ти просто ще не почав. Почни.',
  'Хаос у голові лікується одним виконаним пунктом.',
  'Досить чекати ідеального ранку. Цей — достатньо хороший.',
  'Зроби одне. Похвали себе. Потім ще одне.',
]

export function Prophecy({ needLift }) {
  const key = 'prophecy:' + dayKey()
  const opened = useLiveQuery(() => getSetting(key, false), [key])
  const n = issueNo()
  const list = needLift ? LIFT : BRIGHT
  const text = list[(n * 7 + (needLift ? 3 : 0)) % list.length]
  if (opened === undefined) return null
  return (
    <motion.button
      className={`prophecy ${opened ? 'open' : ''} ${needLift ? 'lift' : ''}`}
      onClick={() => !opened && setSetting(key, true)}
      whileTap={opened ? undefined : { scale: 0.98 }}
      data-cursor={opened ? undefined : 'відкрити'}
      aria-label="Передбачення дня"
    >
      <motion.span className="pr-star" animate={{ rotate: opened ? 180 : 0 }} transition={{ type: 'spring', visualDuration: 0.8, bounce: 0.3 }}>✶</motion.span>
      <span className="pr-body">
        <span className="pr-kicker">Передбачення дня{needLift ? ' · підйомне' : ''}</span>
        <AnimatePresence mode="wait" initial={false}>
          {opened ? (
            <motion.span key="t" className="pr-text" initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}>
              {text}
            </motion.span>
          ) : (
            <motion.span key="c" className="pr-closed" exit={{ opacity: 0, y: -6 }}>Торкнись, щоб відкрити</motion.span>
          )}
        </AnimatePresence>
      </span>
    </motion.button>
  )
}
