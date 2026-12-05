import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db.js'

export function useTagMap() {
  const tags = useLiveQuery(() => db.tags.toArray(), [])
  const map = {}
  for (const t of tags || []) map[t.id] = t
  return map
}

// momentId → chainId (перший прив'язаний ланцюжок)
export function useChainByMoment() {
  const chains = useLiveQuery(() => db.chains.toArray(), [])
  const map = {}
  for (const c of chains || []) if (c.momentId && !map[c.momentId]) map[c.momentId] = c.id
  return map
}

// ланцюжки з вузлами
export function useChains() {
  return useLiveQuery(async () => {
    const [chains, nodes] = await Promise.all([db.chains.toArray(), db.thoughts.where('chainId').notEqual('').toArray()])
    const byChain = {}
    for (const n of nodes) if (n.chainId) (byChain[n.chainId] ||= []).push(n)
    return chains
      .map((c) => ({ ...c, nodes: (byChain[c.id] || []).sort((a, b) => a.order - b.order) }))
      .sort((a, b) => (a.status === b.status ? b.createdAt - a.createdAt : a.status === 'open' ? -1 : 1))
  }, [])
}
