// Нативна оболонка Android (Capacitor): кнопка «Назад» і колір системних панелей.
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { get, set, go } from './store.js'

export const isNative = Capacitor.isNativePlatform()

export function nativeTheme(theme) {
  if (!isNative) return
  SystemBars.setStyle({ style: theme === 'paper' ? SystemBarsStyle.Light : SystemBarsStyle.Dark }).catch(() => {})
}

export async function initNative() {
  if (!isNative) return
  document.documentElement.classList.add('native')
  nativeTheme(get().theme)
  const { App } = await import('@capacitor/app')
  // «Назад» спершу закриває шторки й редактор, потім веде на «Сьогодні», і лише тоді згортає застосунок
  App.addListener('backButton', () => {
    const s = get()
    if (s.captureOpen) set({ captureOpen: false, captureText: '' })
    else if (s.momentId) set({ momentId: null })
    else if (s.settingsOpen) set({ settingsOpen: false })
    else if (s.chainId) set({ chainId: null })
    else if (s.screen !== 'today') go('today')
    else App.minimizeApp()
  })
}

// Резервна копія на телефоні: файл у кеш програми → системне меню «Поділитися» (Файли, Диск, Telegram…).
// У старих збірках без цих модулів — копія в буфер обміну.
export async function saveBackup(name, json) {
  if (Capacitor.isPluginAvailable('Filesystem') && Capacitor.isPluginAvailable('Share')) {
    const { uri } = await Filesystem.writeFile({ path: name, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 })
    try {
      await Share.share({ title: 'Нитка — резервна копія', files: [uri] })
    } catch (e) {
      if (!/cancel/i.test(e?.message || '')) throw e
    }
    return 'share'
  }
  await navigator.clipboard.writeText(json)
  return 'clipboard'
}
