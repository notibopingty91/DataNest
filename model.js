// Store money in cents and duration in hundredths of an hour.
export const money = (cents) => (cents / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' €'
export const fmt = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
export const percent = (ratio) => (ratio == null ? '—' : fmt(ratio * 100) + ' %')
export const iso = (d) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
export const date = (str) => new Date(str + 'T12:00:00')
export const pretty = (str) =>
  date(str).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
export const monthLabel = (month) =>
  date(month + '-01').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
export const shift = (str, days) => {
  const d = date(str)
  d.setDate(d.getDate() + days)
  return iso(d)
}
export function plusMonths(str, n) {
  const d = date(str)
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0)
  return iso(new Date(last.getFullYear(), last.getMonth(), Math.min(d.getDate(), last.getDate())))
}
export const defaults = () => ({ goal: 600000, rate: 2000, extra: [0, 0, 0], costs: [0, 0, 0] })
export function sample(today) {
  const month = today.slice(0, 7)
  const day = (n) => month + '-' + String(Math.min(n, date(today).getDate())).padStart(2, '0')
  const later = (n) => shift(today, n)
  const clients = ['Studio Nova', 'Maison Alba', 'Kanso', 'Bureau Iris'].map((name, i) => ({
    name,
    id: i + 1,
  }))
  const invoices = [
    [1, 1800, day(3)],
    [2, 1250, day(9)],
    [3, 800, day(16)],
    [4, 550, day(22)],
    [1, 600, day(27)],
    [2, 900, '', later(-6)],
    [3, 450, '', later(8)],
  ].map(([client, amount, paid, due = paid], i) => ({
    id: i + 1,
    client,
    amount: amount * 100,
    paid,
    due,
    issued: shift(due, -12),
    name: 'FAC-' + (101 + i),
  }))
  const expenses = [
    [1, 'Sous-traitance', 250, 5],
    [2, 'Impressions', 125, 13],
    [3, 'Illustrations', 80, 18],
    [4, 'Typographies', 45, 26],
  ].map(([client, name, amount, d], i) => ({ id: i + 1, client, name, amount: amount * 100, day: day(d) }))
  const hours = [
    [1, 'Direction artistique', 30, 4],
    [2, 'Identité de marque', 20, 10],
    [3, 'Site vitrine', 15, 17],
    [4, 'Affiches', 10, 21],
    [1, 'Retouches', 5, 24],
    [0, 'Prospection et gestion', 10, 27],
  ].map(([client, name, time, d], i) => ({
    id: i + 1,
    client,
    name,
    time: time * 100,
    day: day(d),
    status: i < 4 ? 'Facturées' : 'Non facturées',
  }))
  const projects = [
    [1, 'Campagne photo', 'En cours', 5],
    [3, 'Refonte du site', 'À faire', 18],
    [4, 'Série d’affiches', 'Terminé', -3],
  ].map(([client, name, status, n], i) => ({ id: i + 1, client, name, status, due: later(n) }))
  const quotes = [
    [1, 'Campagne photo', 1600, 'Accepté'],
    [3, 'Refonte du site', 950, 'Accepté'],
    [2, 'Catalogue', 1800, 'Refusé'],
    [4, 'Invitations', 650, 'Envoyé'],
  ].map(([client, name, amount, status], i) => ({
    id: i + 1,
    client,
    name,
    amount: amount * 100,
    status,
    day: day(2 + i * 4),
  }))
  return {
    clients,
    invoices,
    expenses,
    hours,
    projects,
    quotes,
    settings: { [month]: { ...defaults(), extra: [380000, 405000, 350000], costs: [55000, 60000, 45000] } },
  }
}

export const sum = (rows, key = 'amount') => rows.reduce((a, r) => a + r[key], 0)
export function calculate(db, month, today) {
  const start = month + '-01'
  const end = shift(plusMonths(start, 1), -1)
  const cutoff = end < today ? end : today
  const prefs = db.settings[month] ?? defaults()
  const byMonth = (r) => r.day >= start && r.day <= cutoff
  const expenses = db.expenses.filter(byMonth)
  const hours = db.hours.filter(byMonth)
  const quotes = db.quotes.filter(byMonth)
  // Include older unpaid invoices and those collected during the selected month.
  const invoices = db.invoices
    .filter((r) => r.issued <= cutoff && (!r.paid || r.paid >= start))
    .map((r) => ({
      ...r,
      status: r.paid && r.paid <= cutoff ? 'Payée' : r.due < cutoff ? 'En retard' : 'En attente',
    }))
    .sort((a, b) => a.due.localeCompare(b.due))
  const paid = invoices.filter((r) => r.status === 'Payée')
  const pending = invoices.filter((r) => r.status !== 'Payée')
  const late = pending.filter((r) => r.status === 'En retard')
  const revenue = sum(paid),
    spent = sum(expenses),
    time = sum(hours, 'time')
  const reserve = (amount) => Math.round((amount * prefs.rate) / 10000)
  const provision = reserve(revenue)
  const available = revenue - spent - provision
  const clients = db.clients
    .map((c, color) => {
      const linked = (r) => r.client === c.id
      const income = sum(paid.filter(linked)),
        cost = sum(expenses.filter(linked))
      return { ...c, color, income, cost, profit: income - cost, share: revenue ? income / revenue : null }
    })
    .sort((a, b) => b.profit - a.profit)
  const accepted = quotes.filter((q) => q.status === 'Accepté').length
  const refused = quotes.filter((q) => q.status === 'Refusé').length
  const weeks = []
  for (let day = start; day <= end; day = shift(day, 7)) {
    const last = shift(day, 6) > end ? end : shift(day, 6)
    const inside = (x) => x >= day && x <= last
    weeks.push({
      day,
      last,
      income: sum(paid.filter((r) => inside(r.paid))),
      cost: sum(expenses.filter((r) => inside(r.day))),
    })
  }
  // Three consecutive rolling periods. Overdue invoices have no reliable payment date.
  let balance = available
  const forecast = prefs.extra.map((extra, i) => {
    const from = plusMonths(cutoff, i),
      until = plusMonths(cutoff, i + 1)
    const expected = sum(pending.filter((r) => r.due >= from && r.due < until))
    const cost = prefs.costs[i],
      held = reserve(expected + extra)
    balance += expected + extra - cost - held
    return { from, until: shift(until, -1), expected, extra, cost, held, balance }
  })
  return {
    month,
    cutoff,
    prefs,
    invoices,
    paid,
    pending,
    late,
    revenue,
    spent,
    time,
    expenses,
    hours,
    quotes,
    clients,
    projects: db.projects,
    available,
    provision,
    unpaid: sum(pending),
    weeks,
    forecast,
    accepted,
    refused,
    general: sum(expenses.filter((r) => !r.client)),
    free: sum(
      hours.filter((r) => r.status === 'Non facturées'),
      'time',
    ),
    hourly: time ? Math.round(((revenue - spent) * 100) / time) : null,
    conversion: accepted + refused ? accepted / (accepted + refused) : null,
    progress: prefs.goal ? revenue / prefs.goal : null,
  }
}
