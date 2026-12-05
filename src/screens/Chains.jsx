import { motion } from 'framer-motion'
import { createChain, NODE_TYPES } from '../db.js'
import { openChain } from '../store.js'
import { useChains } from '../hooks.js'
import { IPlus } from '../ui/Icons.jsx'
import { T } from '../ui/motion.js'
import { EdEmpty } from '../ui/Editorial.jsx'

export function ChainCard({ c, onOpen }) {
  const conclusion = c.conclusion || c.nodes.find((n) => n.nodeType === 'conclusion')?.text
  const action = c.nextAction || c.nodes.find((n) => n.nodeType === 'action')?.text
  const resolved = c.status === 'resolved'
  return (
    <motion.button layout="position" transition={T.ui} className="ccard" data-cursor="відкрити" onClick={onOpen} data-chain-id={c.id}>
      <motion.div className="cbg" layoutId={`chain-bg-${c.id}`} transition={T.screen} />
      <div className="cin">
        <motion.h3 layoutId={`chain-title-${c.id}`} transition={T.screen}>{c.title || c.nodes[0]?.text || 'Без назви'}</motion.h3>
        <div className="cmeta">
          <MiniThread nodes={c.nodes} resolved={resolved} />
          <span>{c.nodes.length} {c.nodes.length === 1 ? 'вузол' : c.nodes.length < 5 ? 'вузли' : 'вузлів'}</span>
          {resolved && <span style={{ color: 'var(--accent)', fontWeight: 700 }}>розібрано</span>}
        </div>
        {(resolved || (conclusion && action)) && (
          <div className="cres">
            {conclusion && <div><b style={{ color: 'var(--accent)' }}>Висновок</b><span>{conclusion}</span></div>}
            {action && <div><b style={{ color: 'var(--t-action)' }}>Дія</b><span>{action}</span></div>}
          </div>
        )}
      </div>
    </motion.button>
  )
}

function MiniThread({ nodes, resolved }) {
  const list = nodes.slice(0, 9)
  return (
    <span className="minithread">
      {list.map((n, i) => (
        <span key={n.id} style={{ display: 'contents' }}>
          {i > 0 && <s style={resolved ? { background: 'var(--accent)' } : null} />}
          <i style={{ background: NODE_TYPES[n.nodeType]?.color }} />
        </span>
      ))}
    </span>
  )
}

export function Chains() {
  const chains = useChains()
  if (!chains) return null
  const open = chains.filter((c) => c.status === 'open')
  const resolved = chains.filter((c) => c.status === 'resolved')

  async function newChain() {
    const c = await createChain()
    openChain(c.id)
  }

  return (
    <div className="screen">
      <div className="head">
        <h1>Ланцюжки</h1>
        <button className="btn small" onClick={newChain}><IPlus size={16} /> Новий</button>
      </div>
      <p className="dek">Одна думка за раз. Від хаосу — до дії.</p>
      <section className="section">
        <div className="section-title">Відкриті <span className="n">{open.length}</span></div>
        {open.length ? (
          <div className="list">{open.map((c) => <ChainCard key={c.id} c={c} onOpen={() => openChain(c.id)} />)}</div>
        ) : (
          <EdEmpty title="Жодного вузла." text="Почни з думки у Вхідних або натисни «Новий»." onClick={newChain} cta="Новий ланцюжок" />
        )}
      </section>
      {resolved.length > 0 && (
        <section className="section">
          <div className="section-title">Розібрані <span className="n">{resolved.length}</span></div>
          <div className="list">{resolved.map((c) => <ChainCard key={c.id} c={c} onOpen={() => openChain(c.id)} />)}</div>
        </section>
      )}
    </div>
  )
}
