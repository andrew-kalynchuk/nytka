import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'framer-motion'
import { db } from '../db.js'
import { useNow, set, openChain, go } from '../store.js'
import { todayTitle, startOfDay, addDays, isSameDay, nextOccurrence, countdown, formatDate, relativeDay, formatTime } from '../lib/time.js'
import { MomentCard, setDone } from '../ui/MomentCard.jsx'
import { useTagMap, useChainByMoment, useChains } from '../hooks.js'
import { IGear } from '../ui/Icons.jsx'
import { ChainCard } from './Chains.jsx'
import { issueNo, lineOfDay, ThreadArt, Intention, EdEmpty, Contents, Guide, Prophecy } from '../ui/Editorial.jsx'
import { spring } from '../ui/motion.js'

const rise = (i) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { ...spring(520, 0.12), delay: 0.05 + i * 0.07 },
})

const monthYear = new Intl.DateTimeFormat('uk-UA', { month: 'long', year: 'numeric' })

export function Today() {
  const now = useNow()
  const tagMap = useTagMap()
  const chainBy = useChainByMoment()
  const chains = useChains()
  const moments = useLiveQuery(() => db.moments.toArray(), [])
  const inboxCount = useLiveQuery(() => db.thoughts.filter((t) => !t.chainId).count(), [])
  const casesCount = useLiveQuery(() => db.cases.count(), [])
  const d = new Date(now)
  const { weekday } = todayTitle(d)

  if (!moments) return null
  const sod = startOfDay(now).getTime()
  const weekAgo = addDays(new Date(sod), -6).getTime()

  const deadlines = moments
    .filter((m) => m.type === 'deadline' && (m.status === 'active' || (m.doneAt && m.doneAt >= sod)))
    .sort((a, b) => (a.status === b.status ? a.date - b.date : a.status === 'active' ? -1 : 1))
  const active = deadlines.filter((m) => m.status === 'active')
  const lead = active[0]
  const rest = [...active.slice(1, 7), ...deadlines.filter((m) => m.status === 'done')]

  const todays = moments
    .filter((m) => m.type !== 'deadline' && isSameDay(nextOccurrence(m, d), now))
    .sort((a, b) => a.date - b.date)
  const soon = moments
    .filter((m) => m.type !== 'deadline' && m.status === 'active')
    .map((m) => ({ m, t: nextOccurrence(m, d).getTime() }))
    .filter(({ t }) => t >= addDays(new Date(sod), 1).getTime() && t < addDays(new Date(sod), 8).getTime())
    .sort((a, b) => a.t - b.t)
    .map(({ m }) => m)

  const doneWeek = moments.filter((m) => m.doneAt && m.doneAt >= weekAgo).length
  const openChains = (chains || []).filter((c) => c.status === 'open')
  const resolvedWeek = (chains || []).filter((c) => c.status === 'resolved').length

  return (
    <div className="screen wide today">
      {/* Шапка, як у журналу */}
      <motion.div className="masthead" {...rise(0)}>
        <span>Нитка</span>
        <span className="sep">/</span>
        <span>Щоденник</span>
        <span className="sep hide-sm">/</span>
        <span className="hide-sm">Розбір</span>
        <span className="mh-right">№ {issueNo(d)}<span className="hide-sm"> · {monthYear.format(d).replace(' р.', '')}</span></span>
        <button className="iconbtn mobile-only" onClick={() => set({ settingsOpen: true })} aria-label="Дані й налаштування"><IGear size={18} /></button>
      </motion.div>

      <div className="hero">
        <motion.h1 className="hero-title" {...rise(1)}>{weekday}</motion.h1>
        <ThreadArt className="hero-art" />
        <motion.p className="hero-dek" {...rise(2)}>{lineOfDay(d)}</motion.p>
      </div>

      <Guide />

      <Contents
        items={[
          { title: 'Записати', desc: 'Дедлайн, подія чи думка — одним рядком', onClick: () => set({ captureOpen: true }), primary: true, cursor: 'запис' },
          { title: 'Вхідні', desc: inboxCount ? 'Думки, що чекають розбору' : 'Тут збираються думки без дати', badge: inboxCount || null, onClick: () => go('inbox'), cursor: 'відкрити' },
          { title: 'Розбір з ШІ', desc: 'Одне питання — розкладене по поличках', onClick: () => go('ai'), cursor: 'розбір' },
          { title: 'Таймлайн', desc: 'Увесь місяць на одній сторінці', onClick: () => go('timeline'), cursor: 'відкрити' },
        ]}
      />

      <div className="ed-grid">
        {/* Ліва колонка: головне і дедлайни */}
        <div className="ed-main">
          <motion.section className="ed-block" {...rise(3)}>
            <span className="ed-label">Головне сьогодні</span>
            {lead ? <Lead m={lead} now={now} chainId={chainBy[lead.id]} /> : (
              <EdEmpty
                title="Жодних пожеж."
                text="Запиши те, що справді важливо: «здати звіт 12 грудня»."
                onClick={() => set({ captureOpen: true })}
                cta="Додати дедлайн"
              />
            )}
          </motion.section>

          {rest.length > 0 && (
            <motion.section className="ed-block" {...rise(4)}>
              <span className="ed-label">Далі в черзі <i>{active.length - 1 > 0 ? active.length - 1 : ''}</i></span>
              <div className="list">
                {rest.map((m) => <MomentCard key={m.id} m={m} now={now} tagMap={tagMap} chainId={chainBy[m.id]} />)}
              </div>
            </motion.section>
          )}

          <motion.section className="ed-block" {...rise(5)}>
            <span className="ed-label">Сьогодні</span>
            {todays.length ? (
              <div className="list">
                {todays.map((m) => <MomentCard key={m.id} m={m} now={now} tagMap={tagMap} chainId={chainBy[m.id]} showDate={false} />)}
              </div>
            ) : (
              <EdEmpty title="Вільний день." text="Простір, щоб зробити одну річ добре." onClick={() => set({ captureOpen: true, captureText: 'сьогодні о ' })} cta="Додати подію" />
            )}
          </motion.section>

          {soon.length > 0 && (
            <motion.section className="ed-block" {...rise(6)}>
              <span className="ed-label">Найближчий тиждень</span>
              <div className="list">
                {soon.map((m) => <MomentCard key={m.id} m={m} now={now} tagMap={tagMap} chainId={chainBy[m.id]} />)}
              </div>
            </motion.section>
          )}
        </div>

        {/* Права колонка: намір, цифри, розбори */}
        <aside className="ed-side">
          <motion.div className="ed-block" {...rise(4)}>
            <Intention />
          </motion.div>

          <motion.div className="ed-block" {...rise(5)}>
            <span className="ed-label">Тиждень у цифрах</span>
            <div className="stats">
              <Stat n={doneWeek} label="виконано за 7 днів" onClick={() => go('timeline')} />
              <Stat n={active.length} label="активних дедлайнів" onClick={() => go('timeline')} />
              <Stat n={inboxCount ?? 0} label="думок у Вхідних" onClick={() => go('inbox')} />
              <Stat n={(casesCount ?? 0) + resolvedWeek} label="розборів і висновків" onClick={() => go('ai')} />
            </div>
          </motion.div>

          <motion.div className="ed-block" {...rise(6)}>
            <span className="ed-label">Відкриті ланцюжки</span>
            {openChains.length ? (
              <div className="list">
                {openChains.slice(0, 4).map((c) => <ChainCard key={c.id} c={c} onOpen={() => openChain(c.id)} />)}
              </div>
            ) : (
              <EdEmpty title="У голові тихо." text="Або ще не записано. Думки без дати падають у Вхідні." onClick={() => go('chains')} cta="Новий ланцюжок" />
            )}
          </motion.div>

          <motion.p className="ed-script" {...rise(7)}>стань трохи кращим</motion.p>
        </aside>
      </div>

      <Prophecy needLift={active.some((m) => m.date < now) || (doneWeek === 0 && active.length > 0) || (inboxCount ?? 0) >= 5} />

      <div className="colophon">
        <span>Маленькі кроки · великі зміни</span>
        <span className="rule" />
        <span>№ {issueNo(d)}</span>
      </div>
    </div>
  )
}

function Lead({ m, now, chainId }) {
  const cd = countdown(m.date, now)
  const rel = relativeDay(m.date, new Date(now))
  const when = rel ? rel + (m.allDay ? '' : ` о ${formatTime(m.date)}`) : formatDate(m.date, { allDay: m.allDay })
  return (
    <div className={`lead ${cd.overdue ? 'over' : ''}`} data-moment-id={m.id}>
      <button className="lead-title" onClick={() => set({ momentId: m.id })}>{m.title}</button>
      <div className="lead-meta">
        <span className="lead-count">{cd.overdue ? 'прострочено ' : ''}{cd.text}</span>
        <span className="lead-when">{cd.overdue ? '' : 'лишилось · '}{when}</span>
      </div>
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn primary small" data-cursor="готово" onClick={() => setDone(m, true)}>Виконано</button>
        {chainId && <button className="btn small" onClick={() => openChain(chainId)}>Ланцюжок</button>}
      </div>
    </div>
  )
}

function Stat({ n, label, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag className="stat" onClick={onClick}>
      {onClick && <span className="stat-go" aria-hidden="true">↗</span>}
      <span className="stat-n">{n}</span>
      <span className="stat-l">{label}</span>
    </Tag>
  )
}
