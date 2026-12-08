import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Sheet } from './Sheet.jsx'
import { db, exportAll, importAll, getSetting, setSetting } from '../db.js'
import { set, useStore, toast, setTheme } from '../store.js'
import { IDownload, IUpload } from './Icons.jsx'
import { checkOta, WEB_VERSION } from '../ota.js'
import { isNative, saveBackup } from '../native.js'

let installEvent = null
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installEvent = e
})

export function SettingsSheet() {
  const open = useStore((s) => s.settingsOpen)
  const close = () => set({ settingsOpen: false })
  return (
    <Sheet open={open} onClose={close} label="Налаштування">
      {open && <Body />}
    </Sheet>
  )
}

function ThemeSection() {
  const theme = useStore((s) => s.theme)
  return (
    <>
      <h2>Вигляд</h2>
      <div className="chips" style={{ marginTop: 0, marginBottom: 22 }}>
        <button className={`chip ${theme === 'paper' ? 'on' : ''}`} onClick={() => setTheme('paper')}>Папір</button>
        <button className={`chip ${theme === 'graphite' ? 'on' : ''}`} onClick={() => setTheme('graphite')}>Графіт</button>
      </div>
    </>
  )
}

function Body() {
  const fileRef = useRef()
  const [canInstall, setCanInstall] = useState(!!installEvent)
  const stats = useLiveQuery(async () => ({
    moments: await db.moments.count(),
    thoughts: await db.thoughts.count(),
    chains: await db.chains.count(),
  }), [])
  const [persisted, setPersisted] = useState(null)

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted)
    const t = setInterval(() => setCanInstall(!!installEvent), 1000)
    return () => clearInterval(t)
  }, [])

  async function doExport() {
    const data = await exportAll()
    const json = JSON.stringify(data, null, 2)
    const name = `nytka-${new Date().toISOString().slice(0, 10)}.json`
    if (isNative) {
      try {
        const how = await saveBackup(name, json)
        if (how === 'clipboard') toast('Копію скопійовано. Встав у Telegram «Збережене» або в нотатки', null, 6000)
      } catch (err) {
        toast(`Не вийшло зберегти: ${err.message || err}`, null, 6000)
      }
      return
    }
    const blob = new Blob([json], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    toast('Копію збережено')
  }

  async function doImport(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      await importAll(data)
      toast(`Імпортовано: ${data.moments?.length || 0} моментів, ${data.thoughts?.length || 0} думок`)
    } catch (err) {
      toast(err.message || 'Не вдалося прочитати файл')
    }
  }

  async function persist() {
    const ok = await navigator.storage?.persist?.()
    setPersisted(ok)
    toast(ok ? 'Браузер не чиститиме дані сам' : 'Браузер не дозволив — роби експорт')
  }

  return (
    <div>
      <ThemeSection />
      <h2>Дані</h2>
      <p style={{ color: 'var(--text-2)', marginTop: -6, fontSize: 14 }}>
        {isNative
          ? 'Усе зберігається в програмі на цьому телефоні. Видалиш програму або очистиш її дані без експорту — втратиш усе.'
          : 'Усе зберігається лише в цьому браузері на цьому пристрої. Очистиш дані браузера без експорту — втратиш усе.'}
        {stats && <><br /><b>{stats.moments}</b> моментів · <b>{stats.thoughts}</b> думок · <b>{stats.chains}</b> ланцюжків</>}
      </p>
      <div className="row" style={{ margin: '14px 0' }}>
        <button className="btn primary" onClick={doExport}><IDownload size={17} /> Експорт JSON</button>
        <button className="btn" onClick={() => fileRef.current.click()}><IUpload size={17} /> Імпорт JSON</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={doImport} />
      </div>
      <p style={{ color: 'var(--muted)', fontSize: 13 }}>Імпорт додає записи до наявних (однакові — оновлює). Так переносиш дані між ноутбуком і телефоном.</p>
      {persisted === false && !isNative && (
        <button className="btn small" onClick={persist} style={{ marginTop: 6 }}>Попросити браузер не видаляти дані</button>
      )}
      <AISection />
      {canInstall && (
        <>
          <h2 style={{ marginTop: 22 }}>Встановлення</h2>
          <button className="btn" onClick={async () => { await installEvent.prompt(); installEvent = null; setCanInstall(false) }}>Встановити Нитку як застосунок</button>
        </>
      )}
      <h2 style={{ marginTop: 22 }}>Оновлення</h2>
      <div className="row">
        <span style={{ color: 'var(--text-2)', fontSize: 14, flex: 1 }}>Версія <b>{WEB_VERSION}</b>. Нові версії підтягуються самі при запуску.</span>
        <button className="btn small" onClick={() => checkOta(true)}>Перевірити зараз</button>
      </div>
      <p style={{ color: 'var(--muted)', fontSize: 13, marginTop: 18 }}>
        Клавіші на ноутбуці: <kbd>N</kbd> — швидкий запис, <kbd>/</kbd> — пошук, <kbd>1</kbd>–<kbd>6</kbd> — екрани, <kbd>Esc</kbd> — закрити.
      </p>
    </div>
  )
}

function AISection() {
  const key = useLiveQuery(() => getSetting('aiKey', ''), [])
  const [val, setVal] = useState('')
  if (key === undefined) return null
  return (
    <>
      <h2 style={{ marginTop: 22 }}>ШІ</h2>
      {key ? (
        <div className="row">
          <span style={{ color: 'var(--text-2)', fontSize: 14, flex: 1 }}>Ключ Gemini: <b>…{key.slice(-4)}</b> (лише на цьому пристрої)</span>
          <button className="btn small danger" onClick={() => setSetting('aiKey', '').then(() => toast('Ключ видалено'))}>Видалити ключ</button>
        </div>
      ) : (
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <input className="input" type="password" placeholder="Ключ Gemini API" value={val} onChange={(e) => setVal(e.target.value)} />
          <button className="btn" onClick={() => val.trim() && setSetting('aiKey', val.trim()).then(() => (setVal(''), toast('Ключ збережено')))}>Зберегти</button>
        </div>
      )}
    </>
  )
}
