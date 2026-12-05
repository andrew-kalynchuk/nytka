// Живі оновлення без перевстановлення: при запуску дивимось ota.json у релізі GitHub,
// якщо там новіша версія інтерфейсу — тихо завантажуємо zip і пропонуємо перезапуск.
// Записи не чіпаються: адреса застосунку (https://localhost) лишається та сама.
import { CapacitorHttp } from '@capacitor/core'
import { isNative } from './native.js'
import { toast } from './store.js'

const MANIFEST = 'https://github.com/andrew-kalynchuk/nytka/releases/download/latest/ota.json'
export const WEB_VERSION = typeof __WEB_VERSION__ !== 'undefined' ? __WEB_VERSION__ : '1.0.0'

function newer(a, b) {
  const pa = String(a).split('.').map(Number)
  const pb = String(b).split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0)
  return false
}

let updater = null
async function getUpdater() {
  if (!updater) updater = (await import('@capgo/capacitor-updater')).CapacitorUpdater
  return updater
}

export async function initOta() {
  if (!isNative) return
  const U = await getUpdater()
  // підтверджуємо, що поточна версія запустилась — інакше плагін відкотить її назад
  await U.notifyAppReady().catch(() => {})
  setTimeout(() => checkOta(false), 2500)
}

export async function checkOta(manual = true) {
  if (!isNative) {
    if (manual) toast('Веб-версія оновлюється сама при перезавантаженні сторінки')
    return
  }
  try {
    const U = await getUpdater()
    const res = await CapacitorHttp.get({ url: `${MANIFEST}?t=${Date.now()}`, responseType: 'json' })
    const m = typeof res.data === 'string' ? JSON.parse(res.data) : res.data
    if (!m?.version || !m?.url || !newer(m.version, WEB_VERSION)) {
      if (manual) toast(`У тебе остання версія ${WEB_VERSION}`)
      return
    }
    if (manual) toast(`Завантажую ${m.version}…`)
    const { bundles = [] } = await U.list().catch(() => ({ bundles: [] }))
    let b = bundles.find((x) => x.version === m.version && x.status !== 'error')
    if (!b) b = await U.download({ url: m.url, version: m.version })
    await U.next({ id: b.id }) // застосується при наступному згортанні
    toast(`Оновлення ${m.version} готове`, { label: 'Оновити зараз', run: () => U.set({ id: b.id }) })
  } catch (e) {
    if (manual) toast('Не вдалося перевірити оновлення')
  }
}
