import test from 'node:test'
import assert from 'node:assert/strict'
import { calculate, sample, defaults } from './model.js'

const today = '2026-12-30'
const month = '2026-12'
const snapshot = (db) => calculate(db, month, today)

test('Les montants du bilan concordent avec les lignes fictives', () => {
  const m = snapshot(sample(today))
  assert.equal(m.revenue, 500000)
  assert.equal(m.spent, 50000)
  assert.equal(m.provision, 100000)
  assert.equal(m.available, 350000)
  assert.equal(m.unpaid, 135000)
  assert.equal(m.late[0].amount, 90000)
  assert.equal(m.progress, 5 / 6)
  assert.equal(m.free, 1500)
  assert.equal(m.time, 9000)
  assert.equal(m.hourly, 5000)
  assert.equal(m.conversion, 2 / 3)
  assert.deepEqual(
    m.clients.map((c) => c.profit),
    [215000, 112500, 72000, 50500],
  )
  assert.deepEqual(
    m.clients.map((c) => c.share),
    [0.48, 0.25, 0.16, 0.11],
  )
  assert.deepEqual(
    m.forecast.map((r) => r.balance),
    [635000, 899000, 1134000],
  )
})
test('Les divisions sans base restent indéfinies et les frais généraux restent séparés', () => {
  const db = sample(today)
  db.invoices = []
  db.quotes = db.quotes.filter((q) => q.status === 'Envoyé')
  db.hours = []
  db.settings[month] = { ...defaults(), goal: 0 }
  db.expenses = [{ day: today, amount: 1795, client: 0 }]
  const m = snapshot(db)
  assert.equal(m.available, -1795)
  assert.equal(m.clients[0].profit, 0)
  assert.equal(m.general, 1795)
  for (const n of [m.progress, m.conversion, m.hourly, m.clients[0].share]) assert.equal(n, null)
})
test('La facture change de mois à l’encaissement, sans double comptage', () => {
  const db = sample(today)
  db.invoices = [{ issued: '2026-11-02', due: '2026-11-30', paid: '2026-12-15', amount: 105, client: 2 }]
  const nov = calculate(db, '2026-11', today)
  assert.equal(nov.revenue, 0)
  assert.equal(nov.pending.length, 1)
  assert.equal(nov.late.length, 0)
  db.settings[month].rate = 1000
  assert.equal(snapshot(db).provision, 11)
  assert.equal(snapshot(db).unpaid, 0)
  assert.equal(snapshot(db).revenue, 105)
})
test('Prévision sans doublons entre périodes, y compris au 29 février', () => {
  const t = '2024-01-31',
    db = sample(t)
  db.invoices = ['2024-01-30', '2024-01-31', '2024-02-28', '2024-02-29', '2024-03-31', '2024-04-30'].map(
    (due, i) => ({ issued: '2024-01-01', due, amount: (i + 1) * 100, client: 2 }),
  )
  const m = calculate(db, '2024-01', t)
  assert.deepEqual(
    m.forecast.map((r) => r.expected),
    [500, 400, 500],
  )
  assert.equal(m.late.length, 1)
})
