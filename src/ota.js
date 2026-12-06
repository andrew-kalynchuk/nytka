// Живі оновлення без перевстановлення: при запуску дивимось ota.json у релізі GitHub,
// якщо там новіша версія інтерфейсу — тихо завантажуємо zip і пропонуємо перезапуск.
// Записи не чіпаються: адреса застосунку (https://localhost) лишається та сама.
import { CapacitorUpdater } from '@capgo/capacitor-updater'
import { isNative } from './native.js'
import { toast } from './store.js'

export const WEB_VERSION = typeof __WEB_VERSION__ !== 'undefined' ? __WEB_VERSION__ : '1.0.0'

function newer(a, b) {
  const pa = String(a).split('.').map(Number)
  const pb = String(b).split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0)
  return false
}

// жоден крок не має висіти вічно
const within = (p, ms, what) =>
  Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what}: немає відповіді ${ms / 1000} с`)), ms))])

// Увага: плагін Capacitor — це Proxy, у якого є будь-яка властивість, зокрема .then.
// Якщо повернути його з async-функції або зробити await, проміс «зависне» назавжди.
// Тому працюємо з ним напряму, без await на самому об'єкті.
const U = CapacitorUpdater

export async function initOta() {
  if (!isNative) return
  // підтверджуємо, що поточна версія запустилась — інакше плагін відкотить її назад
  await within(U.notifyAppReady(), 5000, 'notifyAppReady').catch(() => {})
  setTimeout(() => checkOta(false), 2500)
}

const API = 'https://api.github.com/repos/andrew-kalynchuk/nytka/releases/tags/latest'

const RAW = 'https://raw.githubusercontent.com/andrew-kalynchuk/nytka/ota'

// Що нового: ota.json у гілці ota (raw дає CORS і без переадресацій). Запасний шлях — назва релізу + файл .sha256.
// Модуль оновлень вимагає SHA-256 архіву, тому без checksum не завантажуємо.
async function latest() {
  try {
    const r = await within(fetch(`${RAW}/ota.json?t=${Date.now()}`, { cache: 'no-store' }), 12000, 'ota.json')
    if (r.ok) {
      const m = await r.json()
      if (m?.version && m?.url && m?.checksum) return m
    }
  } catch { /* запасний шлях */ }
  const r = await within(fetch(`${API}?t=${Date.now()}`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' }), 12000, 'GitHub')
  const j = await r.json()
  const version = (j.name || j.body || '').match(/(\d+\.\d+\.\d+)/)?.[1]
  if (!version) throw new Error('не знайшов номер версії')
  const url = `${RAW}/web-${version}.zip`
  const s = await within(fetch(`${url}.sha256?t=${Date.now()}`, { cache: 'no-store' }), 12000, 'checksum')
  const checksum = (await s.text()).trim()
  return { version, url, checksum }
}

export async function checkOta(manual = true) {
  if (!isNative) {
    if (manual) toast('Веб-версія оновлюється сама при перезавантаженні сторінки')
    return
  }
  let step = 'перевірка'
  if (manual) toast('Перевіряю оновлення…', null, 15000)
  try {
    const m = await latest()
    if (!m?.version || !m?.url || !newer(m.version, WEB_VERSION)) {
      if (manual) toast(`У тебе остання версія ${WEB_VERSION}`)
      return
    }
    step = 'завантаження'
    toast(`Завантажую оновлення ${m.version}…`, null, 6000)
    const { bundles = [] } = await within(U.list(), 8000, 'список версій').catch(() => ({ bundles: [] }))
    let b = bundles.find((x) => x.version === m.version && x.status !== 'error')
    if (!b) b = await within(U.download({ url: m.url, version: m.version, checksum: m.checksum }), 120000, 'завантаження zip')
    step = 'підготовка'
    await U.next({ id: b.id }) // застосується при наступному згортанні
    toast(`Оновлення ${m.version} готове`, { label: 'Оновити зараз', run: () => U.set({ id: b.id }) }, 20000)
  } catch (e) {
    const detail = [e?.message, e?.code, e?.data?.message, e?.errorMessage].filter(Boolean).join(' · ')
    if (manual || step !== 'перевірка') toast(`Оновлення (${step}): ${detail.slice(0, 140) || 'невідома помилка'}`, null, 12000)
  }
}
