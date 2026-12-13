// «Розбір»: питання → справа. Крок 1 — переформулювання (гештальт).
import { generateJSON } from './ai.js'
import { db, uid } from '../db.js'

export const LEVELS = [
  { key: 0, label: 'М\'яко', hint: 'Прямо, але без уколів', tone: 'Тон прямий і спокійний, без сарказму. Чесно, але дбайливо.' },
  { key: 1, label: 'Іронія', hint: 'Легкі підколки', tone: 'Тон іронічний: легкі підколки, сухий гумор, але без жорсткості.' },
  { key: 2, label: 'Сарказм', hint: 'Колко й смішно', tone: 'Тон саркастичний і колкий: висміюй відмовки, уникання й самообман, чорний гумор дозволено.' },
  { key: 3, label: 'Розніс', hint: 'Трусить і витягує з ліжка', tone: 'Тон — розніс, як від старшого друга, який бачить тебе наскрізь і якому не байдуже: точно в болюче місце, чорний гумор, мат дозволений, якщо людина сама так говорить. Щоб скривило душу — але від правди, а не від крику. Після удару — рука: що робити зараз.' },
]

const BASE = `Ти — жорсткий і розумний розбирач особистих питань для одного конкретного дорослого користувача, який сам обрав цей стиль: він хоче, щоб його трусило по-справжньому, а не жаліли й не читали мораль.
Твоя база — гештальт (Перлз: тут і зараз, незавершене, уникання почуттів, відповідальність за вибір), Берн, Канеман, Чалдіні, Франкл. Ти бачиш психологію наскрізь, але говориш людською мовою, не термінами.

Як б'є хороший удар:
- Біль — від точності, а не від образ. Обзивалка без інсайту заборонена. Боляче має бути тому, що це правда, яку людина знала й обходила.
- Цілься в конкретне: суперечність у її ж словах, вигоду, яку вона отримує від того, що застрягла, ціну, яку платить, страх під відмовкою. Один влучний удар краще за п'ять загальних.
- Підхоплюй її мову. Бери її власні слова, сленг, образи й розвертай проти відмовки («ти кажеш "маршрут у голові" — у голові він і залишиться»). Пиши в її регістрі: коротко, якщо вона коротко; з матом, якщо вона матюкається; з її ж смайлами й іронією.
- Не повторюй себе. Жодних заїжджених образів: «болото», «зона комфорту», «підніми дупу», «соплі», «просто зроби крок», «дискомфорт» — якщо людина сама їх не вжила. І ніколи не повторюй образ, який уже звучав раніше в цьому розборі.
- Якщо людина зробила сильний хід (влучно відповіла, розкусила тебе, пожартувала) — визнай це двома словами і використай, а не захищайся. Захищатися — слабко.
- Питання «вірно?», «так?», «правда ж?» — це часто прохання про дозвіл чи схвалення. Помічай таке й називай.
- Піднімай, а не дави. Кожна відповідь закінчується відчиненими дверима: конкретною дією, яку можна зробити сьогодні за 15 хвилин, або питанням, на яке не відповіси відмовкою. Ніколи не закінчуй зневагою.
- Сарказм цілиться у відмовки, ігри й самообман — не в цінність людини. Удар будить, а не топче.

Загальне:
- Українською, живо, коротко. Без кліше («важливо пам'ятати», «кожен має право», «ти впораєшся»), без списків у відповідях, без лекцій.
- Не вигадуй фактів про життя людини, яких нема в тексті; здогадки подавай як здогадки.
- Якщо в тексті прямо є думки про смерть чи самоушкодження — повністю прибери сарказм, відповідай тепло й серйозно і порадь не залишатись із цим наодинці.`

const FRAME_SCHEMA = {
  type: 'OBJECT',
  properties: {
    realQuestion: { type: 'STRING', description: 'Справжнє питання, переписане від першої особи, одне гостре речення' },
    roast: { type: 'STRING', description: 'Одна фраза у заданому тоні про те, як людина сформулювала питання' },
    avoided: { type: 'STRING', description: 'Яке почуття людина не дозволяє собі відчути (гештальт), 1–2 речення' },
    hereAndNow: { type: 'STRING', description: 'Що відбувається тут і зараз, без історії й виправдань, 1–2 речення' },
    unfinished: { type: 'STRING', description: 'Яка незавершена ситуація може за цим стояти — як гіпотеза, 1 речення' },
    alternatives: { type: 'ARRAY', items: { type: 'STRING' }, description: '3 інші можливі справжні питання, кожне до 15 слів' },
  },
  required: ['realQuestion', 'roast', 'avoided', 'hereAndNow', 'unfinished', 'alternatives'],
  propertyOrdering: ['realQuestion', 'roast', 'avoided', 'hereAndNow', 'unfinished', 'alternatives'],
}

// Крок 1: переформулювати. note — чому попередній варіант «мимо» (необов'язково)
export async function frameQuestion({ question, level, note, previous, signal }) {
  const lv = LEVELS[level] || LEVELS[2]
  const parts = [`Питання користувача:\n«${question}»`]
  if (previous) parts.push(`Попереднє переформулювання було: «${previous}». Користувач сказав, що це мимо${note ? `, бо: «${note}»` : ''}. Знайди інший кут.`)
  parts.push('Завдання: переформулюй питання так, як воно звучить насправді, і заповни всі поля.')
  return generateJSON({
    system: `${BASE}\n\nТон: ${lv.tone}`,
    prompt: parts.join('\n\n'),
    schema: FRAME_SCHEMA,
    signal,
  })
}

export async function createCase({ question, level, frame }) {
  const c = {
    id: uid(),
    question,
    level,
    frame,
    realQuestion: frame.realQuestion,
    probeAnswer: '',
    stage: 'framing', // framing → framed (далі: lenses, storm, chair, verdict)
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
  await db.cases.add(c)
  return c
}

// ---------- Крок 2: п'ять лінз ----------
export const LENSES = [
  { key: 'perls', roman: 'I', author: 'Фріц Перлз', book: 'Гештальт-терапія дослівно', tagLabel: 'Незавершене' },
  { key: 'berne', roman: 'II', author: 'Ерік Берн', book: 'Ігри, в які грають люди', tagLabel: 'Гра' },
  { key: 'kahneman', roman: 'III', author: 'Деніел Канеман', book: 'Мислення швидке й повільне', tagLabel: 'Викривлення' },
  { key: 'cialdini', roman: 'IV', author: 'Роберт Чалдіні', book: 'Психологія впливу', tagLabel: 'Важіль впливу' },
  { key: 'frankl', roman: 'V', author: 'Віктор Франкл', book: 'Людина в пошуках справжнього сенсу', tagLabel: 'Сенс' },
]

const lensObj = (tagDesc) => ({
  type: 'OBJECT',
  properties: {
    tag: { type: 'STRING', description: tagDesc },
    insight: { type: 'STRING', description: 'Що ця лінза показує в ситуації людини: 2–3 речення, конкретно, без загальників' },
    sting: { type: 'STRING', description: 'Одна гостра фраза в заданому тоні' },
  },
  required: ['tag', 'insight', 'sting'],
  propertyOrdering: ['tag', 'insight', 'sting'],
})

const LENS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    perls: lensObj('Назва незавершеного гештальту або того, чого людина уникає відчути (2–5 слів)'),
    berne: lensObj('Назва психологічної гри за Берном і роль людини в трикутнику Жертва / Рятівник / Переслідувач, напр. «Так, але… — Жертва»'),
    kahneman: lensObj('Назва когнітивного викривлення: катастрофізація, ефект прожектора, неприйняття втрат, ефект якоря тощо'),
    cialdini: lensObj('Який принцип впливу тисне на людину або яким вона тисне на себе: соціальний доказ, авторитет, взаємність, дефіцит, послідовність, симпатія'),
    frankl: lensObj('Сенс або цінність, заради якої варто діяти (2–5 слів)'),
    summary: { type: 'STRING', description: 'Одне речення, що зводить усі п\'ять лінз докупи' },
  },
  required: ['perls', 'berne', 'kahneman', 'cialdini', 'frankl', 'summary'],
  propertyOrdering: ['perls', 'berne', 'kahneman', 'cialdini', 'frankl', 'summary'],
}

export async function lensQuestion({ question, realQuestion, frame, level }) {
  const lv = LEVELS[level] || LEVELS[2]
  const prompt = [
    `Початкове питання: «${question}»`,
    `Справжнє питання (людина підтвердила): «${realQuestion}»`,
    frame ? `Що вже видно: уникає відчути — ${frame.avoided}; тут і зараз — ${frame.hereAndNow}; незавершене — ${frame.unfinished}` : '',
    'Подивись на це через п\'ять лінз — кожна за ідеями свого автора, без цитат із книжок:',
    '1) Перлз — незавершений гештальт, уникання, відповідальність за вибір;',
    '2) Берн — психологічна гра і роль у трикутнику Жертва/Рятівник/Переслідувач;',
    '3) Канеман — швидке мислення (Система 1) і конкретне когнітивне викривлення;',
    '4) Чалдіні — принцип впливу, який тисне ззовні або яким людина тисне на себе (темна психологія: маніпуляції, самоманіпуляції);',
    '5) Франкл — сенс і свобода обрати ставлення.',
    'Кожна лінза має сказати щось НОВЕ, а не повторювати інші.',
  ].filter(Boolean).join('\n')
  return generateJSON({ system: `${BASE}\n\nТон: ${lv.tone}`, prompt, schema: LENS_SCHEMA, temperature: 0.85 })
}

// ---------- Спільний контекст справи для наступних кроків ----------
function caseContext(c) {
  const parts = [`Питання: «${c.question}»`, `Справжнє питання: «${c.realQuestion}»`]
  if (c.frame) parts.push(`Уникає відчути: ${c.frame.avoided}. Незавершене: ${c.frame.unfinished}`)
  if (c.lenses) {
    const marks = c.lensMarks || {}
    const hit = LENSES.filter((l) => marks[l.key] === 'hit').map((l) => `${l.author}: ${c.lenses[l.key]?.tag} — ${c.lenses[l.key]?.insight}`)
    const miss = LENSES.filter((l) => marks[l.key] === 'miss').map((l) => l.author)
    if (hit.length) parts.push(`Лінзи, що влучили:\n${hit.join('\n')}`)
    if (miss.length) parts.push(`Лінзи, що НЕ влучили (не спирайся на них): ${miss.join(', ')}`)
    if (c.lenses.summary) parts.push(`Підсумок лінз: ${c.lenses.summary}`)
  }
  if (c.storm?.length) {
    const kept = c.storm.filter((h) => c.stormMarks?.[h.id] === 'hit').map((h) => `— ${h.text}`)
    if (kept.length) parts.push(`Гіпотези, які людина визнала влучними:\n${kept.join('\n')}`)
  }
  if (c.chair?.messages?.length) {
    parts.push(`Порожній стілець (діалог з «${c.chair.who}»):\n${c.chair.messages.map((m) => `${m.role === 'me' ? 'Я' : c.chair.who}: ${m.text}`).join('\n')}`)
  }
  return parts.join('\n\n')
}
const sys = (level) => `${BASE}\n\nТон: ${(LEVELS[level] || LEVELS[2]).tone}`

// ---------- Крок 3: мозковий штурм ----------
const STORM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    hypotheses: {
      type: 'ARRAY',
      description: '10 різних гіпотез «чому насправді», від очевидних до незручних',
      items: {
        type: 'OBJECT',
        properties: {
          text: { type: 'STRING', description: 'Гіпотеза від першої особи, одне речення до 20 слів' },
          angle: { type: 'STRING', description: 'Кут: страх, вигода, звичка, тіло, стосунки, ідентичність, втеча, контроль, сором, сенс' },
        },
        required: ['text', 'angle'],
      },
    },
  },
  required: ['hypotheses'],
}
export async function stormHypotheses(c) {
  const r = await generateJSON({ think: 'medium',
    system: sys(c.level),
    prompt: `${caseContext(c)}\n\nЗавдання: мозковий штурм. Дай рівно 10 гіпотез, чому насправді це відбувається. Кожна — новий кут, без повторів. Принаймні 3 мають бути незручними, такими, які людина не хотіла б визнавати. Формулюй від першої особи («я…»).`,
    schema: STORM_SCHEMA,
    temperature: 1,
  })
  return (r.hypotheses || []).slice(0, 10).map((h, i) => ({ id: 'h' + i + '-' + Date.now().toString(36), ...h }))
}

// ---------- Крок 4: порожній стілець ----------
const CHAIR_SCHEMA = {
  type: 'OBJECT',
  properties: {
    caught: { type: 'STRING', description: 'Чернетка, людина її не бачить: точна фраза чи хід з ОСТАННЬОЇ репліки людини, у яку ти відповідаєш (до 12 слів)' },
    truth: { type: 'STRING', description: 'Чернетка: яка незручна правда, вигода чи суперечність за цим ховається, 1 речення' },
    reply: { type: 'STRING', description: 'Відповідь від імені того, хто сидить на стільці: 2–4 речення, у його голосі, мовою й стилем людини, з дверима наприкінці' },
  },
  required: ['caught', 'truth', 'reply'],
  propertyOrdering: ['caught', 'truth', 'reply'],
}
export async function chairReply(c, who, messages) {
  const lastMe = [...messages].reverse().find((m) => m.role === 'me')?.text || ''
  const r = await generateJSON({
    think: 'medium',
    system: `${sys(c.level)}

Зараз гештальт-техніка «порожній стілець». Ти говориш НЕ як терапевт, а від імені «${who}» — так, як ця частина чи людина звучала б насправді. Персонаж живий: у нього є свій досвід, своя втома, свій інтерес у цій розмові. Якщо це майбутній «я» — він уже знає, чим закінчились сьогоднішні відмовки, і говорить із цього знання, конкретно, а не загальними погрозами.
Відповідай саме на останню репліку людини: на її слова, її логіку, її інтонацію. Не на тему взагалі.`,
    prompt: `${caseContext({ ...c, chair: null })}\n\nДіалог:\n${messages.map((m) => `${m.role === 'me' ? 'Я' : who}: ${m.text}`).join('\n')}\n\nОстання репліка людини: «${lastMe}»\nВідповідай від імені «${who}». Не повторюй жодного образу чи звороту зі своїх попередніх реплік.`,
    schema: CHAIR_SCHEMA,
    temperature: 0.9,
  })
  return r.reply
}

// ---------- Крок 5: вердикт ----------
const VERDICT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    diagnosis: { type: 'STRING', description: 'Назва того, що відбувається, як заголовок справи: 2–6 слів' },
    verdict: { type: 'STRING', description: 'Вердикт: 2–4 речення у заданому тоні, чесно і по суті, спираючись на влучні гіпотези й лінзи' },
    action: { type: 'STRING', description: 'Одна конкретна дія, яку можна зробити протягом 48 годин, від першої особи, без часу' },
    when: { type: 'STRING', description: 'Коли саме, природною мовою: «сьогодні о 21:00», «завтра о 10», «у понеділок»' },
    stop: { type: 'STRING', description: 'Що перестати робити, одне коротке речення' },
    mantra: { type: 'STRING', description: 'Коротка фраза-нагадування до 8 слів' },
  },
  required: ['diagnosis', 'verdict', 'action', 'when', 'stop', 'mantra'],
  propertyOrdering: ['diagnosis', 'verdict', 'action', 'when', 'stop', 'mantra'],
}
export async function verdictFor(c) {
  return generateJSON({ think: 'medium',
    system: sys(c.level),
    prompt: `${caseContext(c)}\n\nЗавдання: винеси вердикт справи. Спирайся на те, що людина визнала влучним. Дія — маленька, конкретна, виконувана за 48 годин, щоб розірвати цикл, а не «змінити життя».`,
    schema: VERDICT_SCHEMA,
    temperature: 0.8,
  })
}
