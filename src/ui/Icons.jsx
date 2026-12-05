const base = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' }
const I = (paths) => ({ size = 20, ...p }) => (
  <svg {...base} width={size} height={size} {...p} aria-hidden="true">{paths}</svg>
)

export const IToday = I(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>)
export const ITimeline = I(<><path d="M6 3v18" /><circle cx="6" cy="7" r="2" fill="currentColor" /><circle cx="6" cy="17" r="2" fill="currentColor" /><path d="M11 7h9M11 12h6M11 17h8" /></>)
export const IInbox = I(<><path d="M3 13h5l1.5 3h5L16 13h5" /><path d="M5.5 5h13L21 13v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z" /></>)
export const IChains = I(<><circle cx="7" cy="5" r="2.2" /><circle cx="17" cy="12" r="2.2" /><circle cx="7" cy="19" r="2.2" /><path d="M8.8 6.4C12 8 14 9 15.2 10.6M15.2 13.4C14 15 12 16 8.8 17.6" /></>)
export const ISearch = I(<><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></>)
export const IPlus = I(<path d="M12 5v14M5 12h14" />)
export const IClock = I(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>)
export const IBack = I(<path d="M15 5l-7 7 7 7" />)
export const IChevL = I(<path d="M14.5 6l-6 6 6 6" />)
export const IChevR = I(<path d="M9.5 6l6 6-6 6" />)
export const IGrip = I(<><circle cx="9" cy="6" r="1.2" fill="currentColor" /><circle cx="15" cy="6" r="1.2" fill="currentColor" /><circle cx="9" cy="12" r="1.2" fill="currentColor" /><circle cx="15" cy="12" r="1.2" fill="currentColor" /><circle cx="9" cy="18" r="1.2" fill="currentColor" /><circle cx="15" cy="18" r="1.2" fill="currentColor" /></>)
export const ITrash = I(<><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></>)
export const ILink = I(<><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>)
export const IGear = I(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>)
export const IMore = I(<><circle cx="5" cy="12" r="1.4" fill="currentColor" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /><circle cx="19" cy="12" r="1.4" fill="currentColor" /></>)
export const IFlag = I(<><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></>)
export const ICalendar = I(<><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>)
export const IDot = I(<><circle cx="12" cy="12" r="3.5" fill="currentColor" /><circle cx="12" cy="12" r="8" /></>)
export const IThought = I(<><path d="M5 18.5V20l3-2h8a4 4 0 0 0 4-4V9a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v5c0 2 .4 3.5 1 4.5z" /></>)
export const IArrowR = I(<path d="M5 12h14M13 6l6 6-6 6" />)
export const IX = I(<path d="M6 6l12 12M18 6L6 18" />)
export const IDownload = I(<><path d="M12 4v11M7 10l5 5 5-5" /><path d="M5 20h14" /></>)
export const IUpload = I(<><path d="M12 15V4M7 9l5-5 5 5" /><path d="M5 20h14" /></>)

export const ISpark = I(<><path d="M12 3l1.8 4.9L18.7 9.7l-4.9 1.8L12 16.4l-1.8-4.9L5.3 9.7l4.9-1.8z" /><path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z" /></>)
export const ISend = I(<><path d="M5 12h13" /><path d="M12 5l7 7-7 7" /></>)
export const IStop = ({ size = 20 }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" /></svg>
export const ICopy = I(<><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" /><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5" /></>)

export const typeIcon = { deadline: IFlag, date: ICalendar, event: IDot, thought: IThought }

// Галочка, що малюється (pathLength)
import { motion } from 'framer-motion'
import { T } from './motion.js'
export function DrawCheck({ on, size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={false} animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }} transition={T.done} />
    </svg>
  )
}

export function Logo({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#161517" />
      <path d="M9 7c8 3 8 6 7 9s-1 6 7 9" stroke="#b23a52" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="9" cy="7" r="2.4" fill="#b23a52" />
      <circle cx="16.2" cy="16" r="2.4" fill="#0b0a0b" stroke="#b23a52" strokeWidth="2" />
      <circle cx="23" cy="25" r="2.4" fill="#b23a52" />
    </svg>
  )
}
