// Тривалості з документації. Лише spring — лінійних кривих немає.
export const spring = (ms, bounce = 0.18) => ({ type: 'spring', visualDuration: ms / 1000, bounce })

export const T = {
  sheet: spring(250, 0.22), // шторка швидкого запису
  fly: spring(400, 0.15), // картка злітає на таймлайн
  thread: spring(350, 0), // нитка дотягується до вузла
  done: spring(300, 0.1), // «виконано»
  resolve: 600, // підсвітка всієї нитки
  screen: spring(300, 0), // перехід між екранами
  ui: spring(220, 0.2),
}

export const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
}
