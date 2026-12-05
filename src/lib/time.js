export function plural(n, [one, few, many]) {
  const a = Math.abs(n) % 100
  const b = a % 10
  if (a > 10 && a < 20) return many
  if (b === 1) return one
  if (b >= 2 && b <= 4) return few
  return many
}

const MIN = 60e3
const HOUR = 60 * MIN
const DAY = 24 * HOUR

// «2 дні 5 год», «3 год 10 хв», «12 хв»
export function countdown(date, now = Date.now()) {
  const diff = new Date(date).getTime() - now
  const abs = Math.abs(diff)
  let s
  if (abs < HOUR) {
    const m = Math.max(1, Math.round(abs / MIN))
    s = `${m} хв`
  } else if (abs < DAY) {
    const h = Math.floor(abs / HOUR)
    const m = Math.floor((abs % HOUR) / MIN)
    s = m ? `${h} год ${m} хв` : `${h} год`
  } else if (abs < 7 * DAY) {
    const d = Math.floor(abs / DAY)
    const h = Math.floor((abs % DAY) / HOUR)
    s = `${d} ${plural(d, ['день', 'дні', 'днів'])}` + (h ? ` ${h} год` : '')
  } else {
    const d = Math.round(abs / DAY)
    s = `${d} ${plural(d, ['день', 'дні', 'днів'])}`
  }
  return { text: s, overdue: diff < 0, soon: diff >= 0 && diff < DAY, ms: diff }
}

const fmtDay = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long' })
const fmtDayYear = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })
const fmtWeekday = new Intl.DateTimeFormat('uk-UA', { weekday: 'short' })
const fmtWeekdayLong = new Intl.DateTimeFormat('uk-UA', { weekday: 'long' })
const fmtTime = new Intl.DateTimeFormat('uk-UA', { hour: '2-digit', minute: '2-digit' })
const fmtMonth = new Intl.DateTimeFormat('uk-UA', { month: 'long', year: 'numeric' })

export function formatDate(date, { allDay = true, withWeekday = true } = {}) {
  const d = new Date(date)
  const sameYear = d.getFullYear() === new Date().getFullYear()
  let s = (sameYear ? fmtDay : fmtDayYear).format(d).replace(' р.', '')
  if (withWeekday) s += `, ${fmtWeekday.format(d)}`
  if (!allDay) s += ` · ${fmtTime.format(d)}`
  return s
}

export function formatTime(date) {
  return fmtTime.format(new Date(date))
}

export function todayTitle(d = new Date()) {
  const wd = fmtWeekdayLong.format(d)
  return { weekday: wd.charAt(0).toUpperCase() + wd.slice(1), date: fmtDay.format(d) }
}

export function monthTitle(d) {
  const s = fmtMonth.format(d).replace(' р.', '')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function startOfDay(d) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export function isSameDay(a, b) {
  return startOfDay(a).getTime() === startOfDay(b).getTime()
}

export function addDays(d, n) {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

export function relativeDay(date, now = new Date()) {
  const diff = Math.round((startOfDay(date) - startOfDay(now)) / DAY)
  if (diff === 0) return 'сьогодні'
  if (diff === 1) return 'завтра'
  if (diff === -1) return 'вчора'
  if (diff === 2) return 'післязавтра'
  return null
}

// наступне входження повторюваної дати
export function nextOccurrence(m, now = new Date()) {
  const d = new Date(m.date)
  if (!m.repeat) return d
  while (d < startOfDay(now)) {
    if (m.repeat === 'yearly') d.setFullYear(d.getFullYear() + 1)
    else if (m.repeat === 'monthly') d.setMonth(d.getMonth() + 1)
    else break
  }
  return d
}
