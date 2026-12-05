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
