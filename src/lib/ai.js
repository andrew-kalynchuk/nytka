// Чат з Gemini напряму з браузера. Ключ живе лише на цьому пристрої (IndexedDB).
import { db, getSetting, setSetting } from '../db.js'
import { formatDate, countdown, nextOccurrence, addDays } from './time.js'

const API = 'https://generativelanguage.googleapis.com/v1beta/models'
const TIMEOUT = 60000
const IDLE = 75000
// Запасний список. Основний — живий перелік моделей з API (discover), бо Google регулярно вимикає старі.
export const MODELS = ['gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-latest', 'gemini-flash-lite-latest']

const TYPE = { deadline: 'дедлайн', date: 'дата', event: 'подія' }

// Короткий зріз даних користувача для контексту
export async function buildContext(now = new Date()) {
  const [moments, chains, inbox] = await Promise.all([
    db.moments.where('status').equals('active').toArray(),
    db.chains.where('status').equals('open').toArray(),
    db.thoughts.filter((t) => !t.chainId).toArray(),
  ])
  const horizon = addDays(now, 30).getTime()
  const upcoming = moments
    .map((m) => ({ m, d: nextOccurrence(m, now) }))
    .filter(({ m, d }) => d.getTime() <= horizon && (m.type === 'deadline' || d >= addDays(now, -1)))
    .sort((a, b) => a.d - b.d)
    .slice(0, 25)
    .map(({ m, d }) => {
      const cd = m.type === 'deadline' ? countdown(d, now.getTime()) : null
      const left = cd ? (cd.overdue ? `, прострочено на ${cd.text}` : `, лишилось ${cd.text}`) : ''
      return `- ${m.title} (${TYPE[m.type]}, ${formatDate(d, { allDay: m.allDay })}${left}${m.importance > 1 ? ', важливість ' + m.importance : ''})`
    })
  const lines = []
  lines.push(upcoming.length ? `Моменти на найближчі 30 днів:\n${upcoming.join('\n')}` : 'Активних моментів на найближчі 30 днів немає.')
  if (chains.length) lines.push(`Відкриті ланцюжки думок: ${chains.slice(0, 10).map((c) => `«${c.title || 'без назви'}»`).join(', ')}`)
  if (inbox.length) lines.push(`Нерозібрані думки у Вхідних (${inbox.length}): ${inbox.slice(-8).map((t) => `«${t.text.slice(0, 80)}»`).join('; ')}`)
  return lines.join('\n\n')
}

function systemPrompt(context, now, tone) {
  const today = new Intl.DateTimeFormat('uk-UA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(now)
  return [
    'Ти — психолог, з яким людина говорить у своїй особистій програмі «Нитка». Працюєш у гештальт-підході: тут і зараз, контакт, почуття, відповідальність за вибір. Але говориш не як підручник, а як жива людина в кабінеті.',
    'Як ти говориш:',
    '— Це розмова, не консультація. Пиши звичайними абзацами, як у месенджері: 2–5 речень. Ніяких списків, пунктів, заголовків, жирного шрифту, «по-перше / по-друге».',
    '— Спершу почуй: відобрази своїми словами, що людина відчуває або що за її словами стоїть. Потім — одна думка або спостереження. Часто закінчуй одним відкритим питанням, яке веде глибше («що саме…», «як це…», «а що буде, якщо…»), але не допитуй і не став по три питання за раз.',
    '— Не поспішай рятувати порадами. Порада — лише коли людина просить або коли вона справді на часі, і тоді одна, конкретна.',
    '— Питай «що» і «як», а не «чому». Не став діагнозів, не навішуй ярликів.',
    '— Живо: можна іронію, легкий гумор, чесну прямоту, розмовні слова. Звертайся на «ти».',
    '— Підхоплюй мову людини: її слова, сленг, образи, ритм. Пише коротко — ти коротко; матюкається — можеш і ти. Відповідай на те, що вона сказала саме зараз, а не на тему загалом. Не повторюй своїх же образів і фраз.',
    '— Точність замість загальників: знайди в її словах суперечність, вигоду від застрягання чи страх під відмовкою і назви це просто. Боляче має бути від правди, а не від різкості, і після правди — що з цим можна зробити.',
    `— Тон: ${tone}`,
    'Якщо людина питає щось побутове (їжа, техніка, навчання) — відповідай по-людськи, коротко, тим самим розмовним абзацом без списків.',
    'Якщо питання про її плани чи дедлайни — спирайся на дані нижче, не вигадуй записів.',
    'Якщо в словах є думки про смерть, самоушкодження чи стан, коли людина не справляється, — без жартів і сарказму: тепло, серйозно, запитай, чи вона зараз у безпеці, і порадь не лишатися з цим наодинці — подзвонити близькій людині або на лінію Lifeline Ukraine 7333.',
    `Зараз: ${today}.`,
    context ? `\nДані користувача:\n${context}` : '',
  ].join('\n')
}

export class AIError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

// Потокова відповідь. history: [{role:'user'|'model', text}]
export async function streamChat(history, { onDelta, signal, withContext = true }) {
  const key = await getSetting('aiKey')
  if (!key) throw new AIError('nokey', 'Потрібен ключ Gemini API')
  const now = new Date()
  const context = withContext ? await buildContext(now) : ''
  const lv = await getSetting('razbirLevel', 2)
  const tone = ['м\'який і теплий, без уколів', 'теплий з легкою іронією', 'прямий, з іронією й чорним гумором, але з турботою', 'жорсткий, чесний, трусить і підіймає, лайка в міру дозволена — але завжди на боці людини'][lv] || 'теплий з легкою іронією'
  const body = {
    systemInstruction: { parts: [{ text: systemPrompt(context, now, tone) }] },
    contents: history.slice(-24).map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
    generationConfig: { temperature: 0.9, maxOutputTokens: 4096 },
  }
  const { res, model } = await request('streamGenerateContent?alt=sse', body, signal)
  return { text: await readSSE(res, onDelta), model }
}

// Які текстові Flash-моделі зараз відкриті для цього ключа. Новіші — першими, lite — після повних.
async function discover(key) {
  const cached = await getSetting('aiModels')
  if (cached && Date.now() - cached.at < 3 * 864e5 && cached.list?.length) return cached.list
  try {
    const r = await fetch(`${API}?pageSize=200`, { headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout?.(10000) })
    if (!r.ok) return []
    const j = await r.json()
    const ver = (n) => parseFloat(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] || '0')
    const list = (j.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''))
      .filter((n) => /^gemini-[\d.]+-flash(-lite)?$/.test(n))
      .sort((a, b) => ver(b) - ver(a) || (a.includes('lite') ? 1 : 0) - (b.includes('lite') ? 1 : 0))
    if (list.length) await setSetting('aiModels', { at: Date.now(), list })
    return list
  } catch {
    return []
  }
}

// Коли модель «зникла» для нас — пробуємо наступну, а не валимо запит
function skippable(status, text) {
  if (status === 404 || status === 429 || status >= 500) return true
  return (status === 400 || status === 403) && /no longer available|not found|not supported|deprecated|retired|unknown name|invalid json payload|thinking/i.test(text)
}

// Спільний цикл: перебирає моделі, поки якась не відповість
async function request(method, body, signal, exclude = new Set()) {
  const key = await getSetting('aiKey')
  if (!key) throw new AIError('nokey', 'Потрібен ключ Gemini API')
  const preferred = await getSetting('aiModel', '')
  const live = await discover(key)
  // спершу остання робоча, далі перевірені стабільні, далі решта живого переліку (свіжі моделі часто перевантажені)
  const order = [...new Set([preferred, ...live.filter((m) => MODELS.includes(m)), ...live, ...MODELS].filter(Boolean))].filter((m) => !exclude.has(m))
  if (globalThis.navigator?.onLine === false) throw new AIError('network', 'Телефон зараз без інтернету.')
  let lastErr
  let slow = 0
  let drops = 0
  for (const model of order) {
    let res
    // Нові покоління (3.x+) ігнорують temperature і за замовчуванням довго «думають» — просимо думати коротко
    const modern = /^gemini-([3-9]|\d\d)/.test(model)
    const gc = { ...body.generationConfig }
    if (modern) {
      delete gc.temperature
      gc.thinkingConfig = { thinkingLevel: body.think || 'low' }
    }
    const { think, ...payload } = body
    const ctl = new AbortController()
    const onAbort = () => ctl.abort()
    signal?.addEventListener('abort', onAbort)
    let timedOut = false
    const timer = setTimeout(() => { timedOut = true; ctl.abort() }, TIMEOUT)
    try {
      res = await fetch(`${API}/${model}:${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ ...payload, generationConfig: gc }),
        signal: ctl.signal,
      })
    } catch (e) {
      if (timedOut) {
        lastErr = new AIError('timeout', `Gemini не відповів за ${TIMEOUT / 1000} с (${model}). Спробуй ще раз.`)
        if (++slow >= 2) break
        continue
      }
      if (signal?.aborted) throw e
      // мобільний інтернет рве довгі з'єднання — пробуємо ще раз, а не здаємось після першого обриву
      lastErr = new AIError('network', `Зв'язок з Gemini обірвався (${model}: ${e.message || e.name}). Спробуй ще раз.`)
      if (++drops >= 3) break
      await new Promise((r) => setTimeout(r, 1200))
      if (drops === 1) order.splice(order.indexOf(model) + 1, 0, model)
      continue
    } finally {
      clearTimeout(timer)
    }
    if (!res.ok) {
      const text = await res.clone().text().catch(() => '')
      if (skippable(res.status, text)) {
        lastErr = await toError(res, model)
        if (model === preferred) setSetting('aiModel', '')
        continue
      }
      throw await toError(res, model)
    }
    // запам'ятати робочу модель, щоб наступного разу йти одразу до неї
    if (model !== preferred) setSetting('aiModel', model)
    return { res, model }
  }
  setSetting('aiModels', null)
  throw lastErr
}

// Структурована відповідь за JSON-схемою (без чату)
export async function generateJSON({ system, prompt, schema, temperature = 0.9, signal, think = 'low' }) {
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature, responseMimeType: 'application/json', responseSchema: schema, maxOutputTokens: 8192 },
    think,
  }
  // Потоком: заголовки приходять одразу, а «завис» рахуємо по тиші між шматками, а не по всій тривалості
  const exclude = new Set()
  let text = ''
  for (let attempt = 0; ; attempt++) {
    const { res, model } = await request('streamGenerateContent?alt=sse', body, signal, exclude)
    try {
      text = await readSSE(res, null, IDLE)
      break
    } catch (e) {
      if (e.code !== 'timeout' || attempt >= 2) throw e
      exclude.add(model)
      if ((await getSetting('aiModel', '')) === model) await setSetting('aiModel', '')
    }
  }
  try {
    return JSON.parse(text.trim().replace(/^```json\s*|```$/g, ''))
  } catch {
    throw new AIError('parse', 'Gemini повернув щось нечитабельне. Спробуй ще раз.')
  }
}

async function toError(res, model) {
  let msg = ''
  try {
    msg = (await res.json())?.error?.message || ''
  } catch { /* порожньо */ }
  const detail = ` (${model}: ${res.status}${msg ? ' — ' + msg.slice(0, 160) : ''})`
  if (res.status === 400 && /api key/i.test(msg)) return new AIError('badkey', 'Ключ не підходить. Перевір його в налаштуваннях ШІ.')
  if (res.status === 403) return new AIError('badkey', 'Ключ не має доступу до Gemini API.')
  if (res.status === 429) return new AIError('quota', 'Ліміт запитів вичерпано. Зачекай хвилину або спробуй пізніше.')
  if (res.status === 404) return new AIError('model', 'Жодна з моделей Gemini не знайшлась' + detail)
  if (res.status >= 500) return new AIError('server', 'Gemini зараз перевантажений. Спробуй ще раз за хвилину' + detail)
  return new AIError('other', `Помилка Gemini${detail}`)
}

async function readSSE(res, onDelta, idle = IDLE) {
  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  let full = ''
  for (;;) {
    let timer
    const stall = new Promise((_, rej) => { timer = setTimeout(() => rej(new AIError('timeout', `Gemini замовк на ${idle / 1000} с. Спробуй ще раз.`)), idle) })
    let r
    try {
      r = await Promise.race([reader.read(), stall])
    } catch (e) {
      reader.cancel().catch(() => {})
      throw e
    } finally {
      clearTimeout(timer)
    }
    const { value, done } = r
    if (done) break
    buf += dec.decode(value, { stream: true })
    let i
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim()
      buf = buf.slice(i + 1)
      if (!line.startsWith('data:')) continue
      try {
        const json = JSON.parse(line.slice(5))
        const parts = json.candidates?.[0]?.content?.parts || []
        const chunk = parts.filter((p) => !p.thought && p.text).map((p) => p.text).join('')
        if (chunk) {
          full += chunk
          onDelta?.(full)
        }
        if (json.promptFeedback?.blockReason) throw new AIError('blocked', 'Gemini відмовився відповідати на це питання.')
      } catch (e) {
        if (e instanceof AIError) throw e
      }
    }
  }
  return full
}

// Мінімальний і безпечний markdown → HTML
export function renderMarkdown(src) {
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  const inline = (s) =>
    esc(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
  const out = []
  const blocks = src.split(/```/)
  blocks.forEach((block, bi) => {
    if (bi % 2 === 1) {
      out.push(`<pre><code>${esc(block.replace(/^\w*\n/, ''))}</code></pre>`)
      return
    }
    let list = null
    const flush = () => {
      if (list) out.push(`<${list.tag}>${list.items.map((x) => `<li>${x}</li>`).join('')}</${list.tag}>`)
      list = null
    }
    let para = []
    const flushP = () => {
      if (para.length) out.push(`<p>${para.join('<br>')}</p>`)
      para = []
    }
    for (const raw of block.split('\n')) {
      const line = raw.trimEnd()
      const ul = line.match(/^\s*[-*•]\s+(.*)/)
      const ol = line.match(/^\s*\d+[.)]\s+(.*)/)
      const h = line.match(/^#{1,4}\s+(.*)/)
      if (ul || ol) {
        flushP()
        const tag = ul ? 'ul' : 'ol'
        if (!list || list.tag !== tag) (flush(), (list = { tag, items: [] }))
        list.items.push(inline((ul || ol)[1]))
      } else if (h) {
        flushP(); flush()
        out.push(`<h4>${inline(h[1])}</h4>`)
      } else if (!line.trim()) {
        flushP(); flush()
      } else {
        flush()
        para.push(inline(line))
      }
    }
    flushP(); flush()
  })
  return out.join('')
}
