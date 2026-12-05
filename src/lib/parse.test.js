import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseCapture } from './parse.js'

// П'ятниця, 4 грудня 2026, 15:00
const REF = new Date(2026, 11, 4, 15, 0)
const ymd = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`

test('приклад з документації: здати курсову 15 грудня → дедлайн', () => {
  const r = parseCapture('здати курсову 15 грудня', REF)
  assert.equal(r.kind, 'moment')
  assert.equal(r.type, 'deadline')
  assert.equal(ymd(r.date), '2026-12-15')
  assert.equal(r.title, 'Здати курсову')
  assert.equal(r.allDay, true)
})

test('без дати → думка', () => {
  const r = parseCapture('а може мені взагалі не туди', REF)
  assert.equal(r.kind, 'thought')
})

test('завтра о 10 — точний час', () => {
  const r = parseCapture('дзвінок завтра о 10', REF)
  assert.equal(ymd(r.date), '2026-12-5')
  assert.equal(r.date.getHours(), 10)
  assert.equal(r.allDay, false)
  assert.equal(r.title, 'Дзвінок')
})

test('дд.мм без року', () => {
  const r = parseCapture('25.12 подарунок мамі', REF)
  assert.equal(ymd(r.date), '2026-12-25')
  assert.equal(r.title, 'Подарунок мамі')
})

test('дд.мм у минулому → наступний рік', () => {
  const r = parseCapture('10.01 сесія', REF)
  assert.equal(ymd(r.date), '2027-1-10')
  assert.equal(r.type, 'date')
})

test('пятниця без апострофа', () => {
  const r = parseCapture('зустріч в пятницю о 18:00', REF)
  assert.equal(r.kind, 'moment')
  assert.equal(r.date.getHours(), 18)
  assert.equal(r.type, 'event')
})

test('день народження → дата, щороку', () => {
  const r = parseCapture('1 березня день народження брата', REF)
  assert.equal(r.type, 'date')
  assert.equal(r.repeat, 'yearly')
  assert.equal(ymd(r.date), '2027-3-1')
})

test('«до» прибирається з назви', () => {
  const r = parseCapture('курсова до 20 грудня', REF)
  assert.equal(r.title, 'Курсова')
  assert.equal(r.type, 'deadline')
})

test('через тиждень', () => {
  const r = parseCapture('подати документи через тиждень', REF)
  assert.equal(ymd(r.date), '2026-12-11')
})

test('теги і важливість', () => {
  const r = parseCapture('здати лабу завтра !!! #універ', REF)
  assert.equal(r.importance, 3)
  assert.deepEqual(r.tags, ['універ'])
  assert.equal(r.title, 'Здати лабу')
})

test('20-го', () => {
  const r = parseCapture('оплатити кімнату 20-го', REF)
  assert.equal(ymd(r.date), '2026-12-20')
  assert.equal(r.type, 'date')
})

test('думка з тегом лишається думкою', () => {
  const r = parseCapture('чому я відкладаю англійську #голова', REF)
  assert.equal(r.kind, 'thought')
  assert.deepEqual(r.tags, ['голова'])
})

test('«зараз» не дата', () => {
  assert.equal(parseCapture('може перейти на заочку вже зараз', REF).kind, 'thought')
})

test('тривалість без «через» не плутає дату', () => {
  const r = parseCapture('15 хвилин розмовної практики завтра о 9', REF)
  assert.equal(ymd(r.date), '2026-12-5')
  assert.equal(r.date.getHours(), 9)
  assert.equal(r.title, '15 хвилин розмовної практики')
})
