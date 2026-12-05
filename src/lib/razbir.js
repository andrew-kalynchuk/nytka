// «Розбір»: питання → справа. Крок 1 — переформулювання (гештальт).
import { generateJSON } from './ai.js'
import { db, uid } from '../db.js'

export const LEVELS = [
  { key: 0, label: 'М\'яко', hint: 'Прямо, але без уколів', tone: 'Тон прямий і спокійний, без сарказму. Чесно, але дбайливо.' },
  { key: 1, label: 'Іронія', hint: 'Легкі підколки', tone: 'Тон іронічний: легкі підколки, сухий гумор, але без жорсткості.' },
  { key: 2, label: 'Сарказм', hint: 'Колко й смішно', tone: 'Тон саркастичний і колкий: висміюй відмовки, уникання й самообман, чорний гумор дозволено.' },
  { key: 3, label: 'Розніс', hint: 'Трусить і витягує з ліжка', tone: 'Тон — жорсткий розніс, як тренер, якому не байдуже: безжальний сарказм до відмовок, чорний гумор, лайка дозволена в міру. Мета — емоційно струснути й підняти до дії.' },
]

const BASE = `Ти — жорсткий розбирач особистих питань для одного конкретного дорослого користувача, який сам обрав цей стиль: він хоче, щоб його емоційно трусили й витягали до дії, а не жаліли.
Ти спираєшся на гештальт-підхід (Перлз: тут і зараз, незавершені ситуації, уникнення почуттів, відповідальність за свій вибір) і бачиш психологію людини наскрізь.
Правила:
- Пиши українською, живою мовою, коротко й гостро. Жодних кліше на кшталт «важливо пам'ятати», «кожен має право».
- Сарказм цілиться у відмовки, ігри, самообман і уникання — не в цінність людини як такої. Удар має будити, а не топтати.
- Не вигадуй фактів про життя користувача, яких нема в тексті; припущення формулюй як гіпотези.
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
