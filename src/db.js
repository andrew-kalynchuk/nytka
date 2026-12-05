import Dexie from 'dexie'

export const db = new Dexie('nytka')

db.version(1).stores({
  // type: deadline | date | event; status: active | done
  moments: 'id, type, date, status, createdAt, *tagIds',
  // chainId: null → «Вхідні»; nodeType: thought | question | fact | assumption | conclusion | action
  thoughts: 'id, chainId, order, createdAt, *tagIds',
  // status: open | resolved
  chains: 'id, status, momentId, createdAt',
  tags: 'id, &name',
})

// v2: чат з ШІ і налаштування
db.version(2).stores({
  messages: 'id, createdAt',
  settings: 'key',
})

// v3: «Розбір» — справи
db.version(3).stores({
  cases: 'id, createdAt, stage',
})

export async function getSetting(key, fallback = null) {
  const row = await db.settings.get(key)
  return row ? row.value : fallback
}
export function setSetting(key, value) {
  return db.settings.put({ key, value })
}

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2))

export const NODE_TYPES = {
  thought: { label: 'Думка', hint: 'Що зараз у голові?', color: 'var(--t-thought)' },
  question: { label: 'Питання', hint: 'Чому? Що саме? Що найгірше може статися?', color: 'var(--t-question)' },
  fact: { label: 'Факт', hint: 'Що я знаю напевно?', color: 'var(--t-fact)' },
  assumption: { label: 'Припущення', hint: 'Що я вважаю правдою без доказів?', color: 'var(--t-assumption)' },
  conclusion: { label: 'Висновок', hint: 'То в чому насправді справа?', color: 'var(--accent)' },
  action: { label: 'Дія', hint: 'Що зроблю і коли?', color: 'var(--t-action)' },
  // гештальт-цикл
  situation: { label: 'Ситуація', hint: '', color: 'var(--text)' },
  g_sense: { label: 'Відчуття', hint: '', color: 'var(--t-thought)' },
  g_aware: { label: 'Усвідомлення', hint: '', color: 'var(--t-fact)' },
  g_need: { label: 'Потреба', hint: '', color: 'var(--t-question)' },
  g_block: { label: 'Переривання', hint: '', color: 'var(--t-assumption)' },
  g_options: { label: 'Енергія', hint: '', color: 'var(--t-action)' },
}
export const NODE_ORDER = ['thought', 'question', 'fact', 'assumption', 'conclusion', 'action']

// логічний наступний тип вузла
export function suggestNext(prevType, nodes = []) {
  const has = (t) => nodes.some((n) => n.nodeType === t)
  switch (prevType) {
    case 'thought': return 'question'
    case 'question': return 'fact'
    case 'assumption': return 'fact'
    case 'fact': return has('assumption') || nodes.length < 4 ? 'assumption' : 'conclusion'
    case 'conclusion': return 'action'
    case 'action': return has('conclusion') ? 'thought' : 'conclusion'
    default: return 'thought'
  }
}

export const MOMENT_TYPES = {
  deadline: { label: 'Дедлайн' },
  date: { label: 'Дата' },
  event: { label: 'Подія' },
}

const TAG_COLORS = ['#b23a52', '#a9a8ae', '#d77d8f', '#7c7880', '#e6e1dc', '#8a3445', '#5d5a60']

export async function ensureTags(names = []) {
  const ids = []
  for (const name of names) {
    let t = await db.tags.where('name').equals(name).first()
    if (!t) {
      const count = await db.tags.count()
      t = { id: uid(), name, color: TAG_COLORS[count % TAG_COLORS.length] }
      await db.tags.add(t)
    }
    ids.push(t.id)
  }
  return ids
}

export async function addMoment(data) {
  const now = Date.now()
  const m = {
    id: data.id || uid(),
    type: data.type || 'deadline',
    title: data.title,
    description: data.description || '',
    date: new Date(data.date).getTime(),
    allDay: data.allDay ?? true,
    importance: data.importance || 1,
    remindBefore: data.remindBefore ?? null,
    repeat: data.repeat || null,
    status: 'active',
    tagIds: data.tagIds || [],
    createdAt: now,
  }
  await db.moments.add(m)
  return m
}

export async function addThought(data) {
  const now = Date.now()
  const t = {
    id: data.id || uid(),
    text: data.text || '',
    nodeType: data.nodeType || 'thought',
    chainId: data.chainId ?? null,
    order: data.order ?? now,
    tagIds: data.tagIds || [],
    createdAt: now,
    updatedAt: now,
  }
  await db.thoughts.add(t)
  return t
}

export async function createChain({ title = '', fromThoughtId = null, mode = 'gestalt' } = {}) {
  const chain = { id: uid(), title, mode, mechanisms: [], status: 'open', conclusion: '', nextAction: '', momentId: null, createdAt: Date.now() }
  await db.transaction('rw', db.chains, db.thoughts, async () => {
    await db.chains.add(chain)
    if (fromThoughtId) {
      const t = await db.thoughts.get(fromThoughtId)
      if (!chain.title && t) await db.chains.update(chain.id, { title: t.text })
      // думка стає «ситуацією» — точкою входу в цикл
      await db.thoughts.update(fromThoughtId, { chainId: chain.id, order: -1, nodeType: mode === 'gestalt' ? 'situation' : 'thought', updatedAt: Date.now() })
    } else if (mode !== 'gestalt') {
      await db.thoughts.add({ id: uid(), text: '', nodeType: 'thought', chainId: chain.id, order: 0, tagIds: [], createdAt: Date.now(), updatedAt: Date.now() })
    }
  })
  return chain
}

export async function moveThoughtToChain(thoughtId, chainId) {
  const last = await db.thoughts.where('chainId').equals(chainId).sortBy('order')
  const order = last.length ? last[last.length - 1].order + 1 : 0
  await db.thoughts.update(thoughtId, { chainId, order, updatedAt: Date.now() })
  await db.chains.update(chainId, { status: 'open' })
}

export async function deleteChain(chainId) {
  await db.transaction('rw', db.chains, db.thoughts, async () => {
    await db.thoughts.where('chainId').equals(chainId).delete()
    await db.chains.delete(chainId)
  })
}

export async function exportAll() {
  const [moments, thoughts, chains, tags, messages, cases] = await Promise.all([
    db.moments.toArray(), db.thoughts.toArray(), db.chains.toArray(), db.tags.toArray(), db.messages.toArray(), db.cases.toArray(),
  ])
  // ключ ШІ в копію не потрапляє
  return { app: 'nytka', version: 3, exportedAt: new Date().toISOString(), moments, thoughts, chains, tags, messages, cases }
}

export async function importAll(data, { replace = false } = {}) {
  if (!data || data.app !== 'nytka') throw new Error('Це не файл Нитки')
  await db.transaction('rw', [db.moments, db.thoughts, db.chains, db.tags, db.messages, db.cases], async () => {
    if (replace) await Promise.all([db.moments.clear(), db.thoughts.clear(), db.chains.clear(), db.tags.clear(), db.messages.clear(), db.cases.clear()])
    // теги з однаковою назвою зливаємо
    const tagMap = {}
    for (const t of data.tags || []) {
      const existing = await db.tags.where('name').equals(t.name).first()
      if (existing && existing.id !== t.id) tagMap[t.id] = existing.id
      else await db.tags.put(t)
    }
    const remap = (ids = []) => ids.map((i) => tagMap[i] || i)
    await db.moments.bulkPut((data.moments || []).map((m) => ({ ...m, tagIds: remap(m.tagIds) })))
    await db.thoughts.bulkPut((data.thoughts || []).map((t) => ({ ...t, tagIds: remap(t.tagIds) })))
    await db.chains.bulkPut(data.chains || [])
    await db.messages.bulkPut(data.messages || [])
    await db.cases.bulkPut(data.cases || [])
  })
}
