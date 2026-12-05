// Чат з Gemini напряму з браузера. Ключ живе лише на цьому пристрої (IndexedDB).
import { db, getSetting, setSetting } from '../db.js'
import { formatDate, countdown, nextOccurrence, addDays } from './time.js'

const API = 'https://generativelanguage.googleapis.com/v1beta/models'
// «-latest» автоматично веде на актуальну Flash; далі — запасні варіанти
export const MODELS = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite']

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

function systemPrompt(context, now) {
  const today = new Intl.DateTimeFormat('uk-UA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(now)
  return [
    'Ти — помічник в особистій програмі «Нитка», де людина веде дедлайни, дати, події й розбирає думки ланцюжками.',
    'Відповідай українською, коротко й по суті: спершу відповідь, потім за потреби 2–5 пунктів. Без води, без повторення питання.',
    'Для побутових питань (їжа, гроші, здоров\'я, навчання, техніка, тексти) давай практичну відповідь. Медичні, юридичні й фінансові рішення — з приміткою звернутися до фахівця, якщо ставки високі.',
    'Якщо питання про плани, дедлайни чи завантаженість — спирайся на дані нижче й не вигадуй записів, яких там нема.',
    'Записувати чи змінювати дані в програмі ти не можеш; якщо людина просить — підкажи, що написати в швидкий запис (кнопка «+»), наприклад «здати звіт 12 грудня».',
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
  const body = {
    systemInstruction: { parts: [{ text: systemPrompt(context, now) }] },
    contents: history.slice(-24).map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
    generationConfig: { temperature: 0.7, maxOutputTokens: 2048 },
  }
  const { res, model } = await request('streamGenerateContent?alt=sse', body, signal)
  return { text: await readSSE(res, onDelta), model }
}

// Спільний цикл: перебирає моделі, поки якась не відповість
async function request(method, body, signal) {
  const key = await getSetting('aiKey')
  if (!key) throw new AIError('nokey', 'Потрібен ключ Gemini API')
  const preferred = await getSetting('aiModel', MODELS[0])
  const order = [preferred, ...MODELS.filter((m) => m !== preferred)]
  let lastErr
  for (const model of order) {
    let res
    try {
      res = await fetch(`${API}/${model}:${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(body),
        signal,
      })
    } catch (e) {
      if (e.name === 'AbortError') throw e
      throw new AIError('network', 'Немає зв\'язку з Gemini. Перевір інтернет.')
    }
    // 404 — моделі нема; 5xx — модель перевантажена: пробуємо наступну
    if (res.status === 404 || res.status >= 500) {
      lastErr = await toError(res, model)
      continue
    }
    if (!res.ok) throw await toError(res, model)
    // запам'ятати робочу модель, щоб наступного разу не ловити 404
    if (model !== preferred) setSetting('aiModel', model)
    return { res, model }
  }
  throw lastErr
}

// Структурована відповідь за JSON-схемою (без чату)
export async function generateJSON({ system, prompt, schema, temperature = 0.9, signal }) {
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature, responseMimeType: 'application/json', responseSchema: schema, maxOutputTokens: 4096 },
  }
  const { res } = await request('generateContent', body, signal)
  const json = await res.json()
  if (json.promptFeedback?.blockReason) throw new AIError('blocked', 'Gemini відмовився розбирати цей текст. Переформулюй.')
  const text = (json.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('')
  try {
    return JSON.parse(text.replace(/^```json\s*|```$/g, ''))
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

async function readSSE(res, onDelta) {
  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  let full = ''
  for (;;) {
    const { value, done } = await reader.read()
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
