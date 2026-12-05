// Розпізнавання швидкого запису: дата, тип моменту, важливість, теги.
// Чиста функція — без DOM і бази, щоб тестувалась у node.
import * as uk from 'chrono-node/uk'

const MONTHS_GEN = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня']

// Нормалізація: різні апострофи → ', «пятниця» → «п'ятниця»
function normalize(text) {
  return text
    .replace(/[’ʼ`´]/g, "'")
    .replace(/(^|[\s,])(в |у )?п(?!')ят/gi, (m, pre, prep) => `${pre}${prep || ''}п'ят`)
}

// Власні правила, яких бракує chrono для української
// 25.12, 25.12.26, 25/12, «20-го», «до 20 числа»
function customRules(text, ref) {
  const out = []
  // дд.мм(.рр|.рррр) / дд/мм
  const re = /(?<![\d.])(\d{1,2})[./](\d{1,2})(?:[./](\d{2}|\d{4}))?(?![\d.])/g
  let m
  while ((m = re.exec(text))) {
    const d = +m[1], mo = +m[2] - 1
    if (d < 1 || d > 31 || mo < 0 || mo > 11) continue
    let y = m[3] ? +m[3] : ref.getFullYear()
    if (m[3] && m[3].length === 2) y += 2000
    let date = new Date(y, mo, d, 12, 0)
    if (!m[3] && endOfDay(date) < ref) date = new Date(y + 1, mo, d, 12, 0)
    out.push({ index: m.index, text: m[0], date, certainHour: false })
  }
  // «20-го», «до 20 числа»
  const re2 = /(?<!\d)(\d{1,2})(?:-го| числа)(?!\w)/gi
  while ((m = re2.exec(text))) {
    const d = +m[1]
    if (d < 1 || d > 31) continue
    let date = new Date(ref.getFullYear(), ref.getMonth(), d, 12, 0)
    if (endOfDay(date) < ref) date = new Date(ref.getFullYear(), ref.getMonth() + 1, d, 12, 0)
    out.push({ index: m.index, text: m[0], date, certainHour: false })
  }
  return out
}

export function endOfDay(d) {
  const x = new Date(d)
  x.setHours(23, 59, 0, 0)
  return x
}

const DATE_WORDS = /(день народження|днюх|(?:^|\s)д\.н\.?|оплат|платіж|заплатит|іспит|екзамен|сесі|річниц|свят|візит|запис до|прийом)/i
const EVENT_WORDS = /(зустріч|подія|концерт|вечірк|поїздк|переїзд|сталось|сталося|було|відбул|прийшов|прийшла|приїзд|приїжджа)/i
const DEADLINE_WORDS = /(^|\s)(до|здати|здач|дедлайн|встигнути|закінчити|доробити|відправити|подати|зробити)(\s|$)/i
const YEARLY_WORDS = /(день народження|днюх|річниц)/i

// Повертає { kind: 'moment'|'thought', title, date, allDay, type, importance, tags, repeat, match }
export function parseCapture(raw, ref = new Date()) {
  let text = normalize(raw.trim())

  // теги #слово
  const tags = []
  text = text.replace(/(^|\s)#([\p{L}\p{N}_-]+)/gu, (_, pre, t) => {
    tags.push(t.toLowerCase())
    return pre
  })

  // важливість: !, !!, !!! (окремим словом або в кінці)
  let importance = 1
  const imp = text.match(/(^|\s)(!{1,3})(?=\s|$)/)
  if (imp) {
    importance = imp[2].length
    text = text.replace(imp[0], imp[1])
  }
  text = text.replace(/\s{2,}/g, ' ').trim()

  const results = []
  for (const r of uk.parse(text, ref, { forwardDate: true })) {
    // «зараз», «15 хвилин» без «через» — це не дата
    if (/^(зараз|тепер|щойно|наразі)$/i.test(r.text.trim())) continue
    if (/^\d+\s*(хв|хвилин\p{L}*|сек\p{L}*|год\p{L}*|годин\p{L}*|дн\p{L}*|день|тиж\p{L}*|місяц\p{L}*|рок\p{L}*|рік)$/iu.test(r.text.trim())) continue
    results.push({
      index: r.index,
      text: r.text,
      date: r.start.date(),
      certainHour: r.start.isCertain('hour'),
    })
  }
  for (const r of customRules(text, ref)) {
    // не дублювати те, що chrono вже знайшов
    if (!results.some((x) => r.index < x.index + x.text.length && x.index < r.index + r.text.length)) results.push(r)
  }
  results.sort((a, b) => a.index - b.index)

  if (!results.length) {
    return { kind: 'thought', title: text, tags, importance }
  }

  const hit = results[0]
  // заголовок = текст без фрази з датою (і без «до» перед нею)
  let before = text.slice(0, hit.index)
  const after = text.slice(hit.index + hit.text.length)
  before = before.replace(/(^|\s)(до|на|в|у|о|з|від)\s*$/i, '$1')
  let title = (before + ' ' + after).replace(/\s{2,}/g, ' ').replace(/^[\s,.:;—-]+|[\s,.:;—-]+$/g, '').trim()
  if (!title) title = text

  let date = hit.date
  const allDay = !hit.certainHour
  if (allDay) date = endOfDay(date)

  let type = 'deadline'
  const hadDo = /(^|\s)до\s*$/i.test(text.slice(0, hit.index)) || DEADLINE_WORDS.test(text)
  if (!hadDo && DATE_WORDS.test(text)) type = 'date'
  else if (!hadDo && EVENT_WORDS.test(text)) type = 'event'
  else if (!hadDo && !DEADLINE_WORDS.test(text) && hit.certainHour) type = 'event'
  // минуле — це подія, а не дедлайн
  if (date < ref && type === 'deadline') type = 'event'

  const repeat = type === 'date' && YEARLY_WORDS.test(text) ? 'yearly' : null

  title = title.charAt(0).toUpperCase() + title.slice(1)

  return { kind: 'moment', title, date, allDay, type, importance, tags, repeat, match: hit.text }
}

export { MONTHS_GEN }
