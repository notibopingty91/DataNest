import {
  calculate,
  iso,
  shift,
  plusMonths,
  pretty,
  monthLabel,
  money,
  fmt,
  percent,
  sample,
  sum,
} from './model.js'

const $ = (s) => document.querySelector(s)
const key = 'dashilo.freelance.v1'
let today = iso(new Date()),
  month = today.slice(0, 7)
let db,
  page,
  m,
  focusHours = false
const dialog = $('#dialog'),
  form = $('#form')
const esc = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const warn = (msg) => {
  $('#error').hidden = !msg
  $('#error').textContent = msg
}
try {
  const saved = JSON.parse(localStorage.getItem(key))
  db = saved?.data ?? sample(today)
  if (saved?.month && saved.month <= month) month = saved.month
  calculate(db, month, today)
} catch {
  db = sample(today)
  warn('Lecture impossible. Un exemple temporaire est affiché.')
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ month, data: db }))
  } catch {
    $('#storage').textContent = 'Stockage indisponible. Modifications temporaires.'
  }
  render()
}

const paths = {
  accueil: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  factures: 'M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21z M9 8h6 M9 12h4',
  clients: 'M14 21v-2a6 5 0 0 0-12 0v2 M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M16 3a4 4 0 0 1 0 8 M17 14q5 1 5 6',
  projets: 'M2 7V5q0-2 2-2h6l3 4h7q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z M2 9h20',
  devis: 'M14 2H5v20h14V7z M14 2v6h5 M9 12h6 M9 16h4',
  previsions: 'M3 18l7-7 4 4 7-9 M15 6h6v6',
  pdf: 'M12 3v12 M7 10l5 5 5-5 M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  add: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M6 18L18 6',
  edit: 'M4 16l12-12q2-2 4 0t0 4L8 20l-5 1z M14 6l4 4',
  del: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  wallet: 'M20 9V6H5a2 2 0 0 1 0-4h13v4M3 4v15q0 2 2 2h15v-6 M21 10h-5a2.5 2.5 0 0 0 0 5h5z',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2',
  target: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 12h.1',
  reset: 'M3 4v6h6 M3 10a9 9 0 1 1 1 7',
  alert: 'M12 3L1.8 21h20.4z M12 10v4m0 3v.1',
}
const icon = (k) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`
const tabs = {
  accueil: 'Accueil',
  factures: 'Factures',
  clients: 'Clients',
  projets: 'Projets',
  devis: 'Devis',
  previsions: 'Prévisions',
}
const names = {
  invoices: 'Facture',
  expenses: 'Dépense',
  hours: 'Temps de travail',
  clients: 'Client',
  projects: 'Projet',
  quotes: 'Devis',
}
const mainTypes = { factures: 'invoices', clients: 'clients', projets: 'projects', devis: 'quotes' }
const palette = ['#135efa', '#ff7872', '#ffcf54', '#48bda8', '#8974d8', '#66bde6', '#ac7696']
const client = (id) => esc(db.clients.find((c) => c.id === id)?.name ?? 'Général')
const tx = (text, sub = '') => `<strong>${text}</strong>${sub ? `<small>${sub}</small>` : ''}`
const colored = (n) => `<strong class="${n < 0 ? 'red' : ''}">${money(n)}</strong>`
const dot = (color) => `<i class="dot" style="background:${color}"></i>`
const period = (r) => pretty(r.from) + ' – ' + pretty(r.until)
const status = (s) =>
  `<span class="tag ${{ 'En retard': 'bad', Refusé: 'bad', Payée: 'good', Accepté: 'good', Terminé: 'good', 'En attente': 'wait', 'À faire': 'wait' }[s] || ''}">${s}</span>`
const controls = (kind, id) => `<div class="actions">
  <button data-edit="${kind}" data-id="${id}" aria-label="Modifier" title="Modifier">${icon('edit')}</button>
  <button data-del="${kind}" data-id="${id}" aria-label="Supprimer" title="Supprimer">${icon('del')}</button></div>`
const addButton = (k) => `<button data-edit="${k}">${icon('add')} ${names[k]}</button>`
const empty = (label) => `<p class="empty">${label}</p>`
function table(headers, rows, message = 'Aucune donnée pour cette période.') {
  if (!rows.length) return empty(message)
  return `<table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows
    .map((row) => `<tr>${row.map((v, i) => `<td data-label="${headers[i]}">${v}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`
}
const section = (heading, action, body) =>
  `<section><div class="row"><h2>${heading}</h2>${action}</div>${body}</section>`
const metric = (label, value, extra, ico, attr = '') => `<button class="metric" ${attr}>
  <span class="metricLabel"><i>${icon(ico)}</i>${label}${icon(attr.startsWith('data-go') ? 'right' : 'edit')}</span>
  <b>${value}</b><span class="meta">${extra}</span></button>`
function metrics() {
  const p = m.prefs
  const progress =
    m.progress == null
      ? 'Définir un objectif'
      : `<span class="track"><i style="width:${Math.min(100, m.progress * 100)}%"></i></span>${percent(m.progress)}`
  return `<div class="metrics">
   ${metric('Argent disponible', money(m.available), `Provision ${percent(p.rate / 10000)} · <span>${money(m.provision)}</span>`, 'wallet', 'data-settings')}
   ${metric('Impayés', money(m.unpaid), m.late.length ? `<span class="red">${money(sum(m.late))} en retard</span>` : 'Aucun retard', 'factures', 'data-go="factures"')}
   ${metric('Objectif mensuel', money(p.goal), progress, 'target', 'data-settings')}
   ${metric('Taux horaire réel', m.hourly == null ? '—' : money(m.hourly) + '<small>/h</small>', `${fmt(m.time / 100)} h dont ${fmt(m.free / 100)} h non facturées`, 'clock', 'data-go="temps"')}
   </div>`
}
function cashChart() {
  const peak = Math.max(100, ...m.weeks.flatMap((w) => [w.income, w.cost]))
  const step = 10 ** Math.floor(Math.log10(peak / 4))
  const max = 4 * Math.ceil(peak / (step * 4)) * step
  const axis = Array.from(
    { length: 5 },
    (_, i) => `<div><span>${money((max * (4 - i)) / 4)}</span></div>`,
  ).join('')
  const groups = m.weeks
    .map((w) => {
      const range = Number(w.day.slice(-2)) + '–' + Number(w.last.slice(-2))
      const label = `Jours ${range} · Encaissé ${money(w.income)} · Dépensé ${money(w.cost)}`
      return `<div class="week" tabindex="0" aria-label="${label}"><i style="height:${(w.income / max) * 100}%"></i><i style="height:${(w.cost / max) * 100}%"></i><small>${range}</small>
      <span class="tip">${money(w.income)} encaissés<br>${money(w.cost)} dépensés</span></div>`
    })
    .join('')
  return section(
    'Flux du mois',
    `<a href="#factures">Détail ${icon('right')}</a>`,
    `<div class="legend"><span>${dot(palette[0])}Encaissements <strong>${money(m.revenue)}</strong></span>
    <span>${dot(palette[1])}Dépenses <strong>${money(m.spent)}</strong></span></div>
    <div class="plot"><div class="axis">${axis}</div><div class="groups">${groups}</div></div>`,
  )
}
function concentration() {
  const high = m.clients.filter((c) => c.share > 0.4)
  return high
    .map(
      (c) =>
        `<div class="notice">${icon('alert')}<span>${esc(c.name)} représente <strong>${percent(c.share)}</strong> de tes revenus, au-dessus du seuil de 40 %.</span></div>`,
    )
    .join('')
}
function shares() {
  const sorted = m.clients.filter((c) => c.income > 0).sort((a, b) => b.income - a.income)
  const count = sorted.length
  if (sorted.length > 5)
    sorted.splice(4, Infinity, {
      name: 'Autres',
      color: 5,
      share: sorted.slice(4).reduce((a, c) => a + c.share, 0),
    })
  let offset = 0
  const stops = sorted.map((c) => {
    const begin = offset
    offset += c.share * 100
    return `${palette[c.color % palette.length]} ${begin}% ${offset}%`
  })
  const list = sorted
    .map(
      (c) =>
        `<div>${dot(palette[c.color % palette.length])}<span>${esc(c.name)}</span><strong>${percent(c.share)}</strong></div>`,
    )
    .join('')
  return section(
    'Revenus par client',
    '<a href="#clients">Classement ' + icon('right') + '</a>',
    m.revenue
      ? `<div class="split"><div class="ring" style="background:conic-gradient(${stops.join(',')})"><div><strong>${count}</strong>client${count > 1 ? 's' : ''}</div></div>
    <div class="shares">${list}</div></div>${concentration()}`
      : empty('Aucun encaissement ce mois-ci.'),
  )
}
function bills(rows) {
  return table(
    ['Facture', 'Client', 'Échéance', 'Montant', 'Statut', ''],
    rows.map((r) => [
      tx(esc(r.name), r.status === 'Payée' ? 'Payée le ' + pretty(r.paid) : ''),
      client(r.client),
      pretty(r.due),
      r.status === 'En retard' ? `<strong class="red">${money(r.amount)}</strong>` : colored(r.amount),
      status(r.status),
      controls('invoices', r.id),
    ]),
    'Aucune facture dans cette liste.',
  )
}
function home() {
  return (
    metrics() +
    `<div class="charts">${cashChart()}${shares()}</div>` +
    section(
      'Factures à encaisser',
      '<a href="#factures">Toutes les factures ' + icon('right') + '</a>',
      bills(m.pending),
    ) +
    `<p>Disponible = encaissements − dépenses payées − provision sur les encaissements. <button class="link" data-settings>Modifier le taux et l’objectif</button></p>`
  )
}
function finances() {
  return (
    section(
      'Factures · ' + money(m.unpaid) + ' à encaisser',
      addButton('invoices'),
      '<p>Factures encaissées ce mois-ci et solde impayé au ' +
        pretty(m.cutoff) +
        ', y compris les mois précédents.</p>' +
        bills([...m.pending, ...m.paid]),
    ) +
    section(
      'Dépenses payées · ' + money(m.spent),
      addButton('expenses'),
      table(
        ['Intitulé', 'Client', 'Paiement', 'Montant', ''],
        m.expenses.map((r) => [
          tx(esc(r.name)),
          client(r.client),
          pretty(r.day),
          money(r.amount),
          controls('expenses', r.id),
        ]),
      ),
    )
  )
}
function ranking() {
  return section(
    'Classement par bénéfice',
    addButton('clients'),
    '<p>Encaissements moins dépenses liées au client. Frais généraux exclus du classement · ' +
      money(m.general) +
      '</p>' +
      table(
        ['Client', 'Encaissé', 'Dépenses', 'Bénéfice', 'Part des revenus', ''],
        m.clients.map((c, i) => [
          tx(i + 1 + '. ' + esc(c.name)),
          money(c.income),
          money(c.cost),
          colored(c.profit),
          `<span class="${c.share > 0.4 ? 'red' : ''}">${percent(c.share)}</span>`,
          controls('clients', c.id),
        ]),
      ) +
      concentration(),
  )
}
function projects() {
  return (
    section(
      'Projets · toutes périodes',
      addButton('projects'),
      table(
        ['Projet', 'Client', 'Échéance', 'Statut', ''],
        m.projects.map((r) => [
          tx(esc(r.name)),
          client(r.client),
          pretty(r.due),
          status(r.status),
          controls('projects', r.id),
        ]),
      ),
    ) +
    '<div id="temps">' +
    section(
      'Temps du mois · ' + fmt(m.time / 100) + ' h',
      addButton('hours'),
      '<p>Taux réel = (encaissements − toutes les dépenses payées) / heures travaillées, même non facturées. Chaque ligne peut regrouper plusieurs jours.</p>' +
        table(
          ['Activité', 'Client', 'Saisie', 'Durée', 'Heures', ''],
          m.hours.map((r) => [
            tx(esc(r.name)),
            client(r.client),
            pretty(r.day),
            fmt(r.time / 100) + ' h',
            r.status,
            controls('hours', r.id),
          ]),
        ),
    ) +
    '</div>'
  )
}
function quotes() {
  return section(
    'Conversion · ' + percent(m.conversion),
    addButton('quotes'),
    `<p>${m.accepted} accepté(s) sur ${m.accepted + m.refused} réponse(s). Les devis envoyés sans réponse sont exclus du calcul.</p>` +
      table(
        ['Devis', 'Client', 'Envoi', 'Montant', 'Statut', ''],
        m.quotes.map((r) => [
          tx(esc(r.name)),
          client(r.client),
          pretty(r.day),
          money(r.amount),
          status(r.status),
          controls('quotes', r.id),
        ]),
      ),
  )
}
function forecast() {
  return section(
    'Trésorerie sur 3 mois',
    '<span class="tag wait">Estimation</span>',
    `<p>Départ au ${pretty(m.cutoff)} · ${money(m.available)} disponibles sur le mois. Chaque période ajoute les factures attendues à échéance et les autres recettes prévues, puis retire les dépenses et la provision de ${percent(m.prefs.rate / 10000)}. Les retards sont exclus.</p>` +
      table(
        ['Période', 'À recevoir', 'Autres recettes', 'Dépenses', 'Provision', 'Solde cumulé', ''],
        m.forecast.map((r, i) => [
          period(r),
          money(r.expected),
          money(r.extra),
          money(r.cost),
          money(r.held),
          colored(r.balance),
          `<button data-plan="${i}" aria-label="Modifier la prévision">${icon('edit')}</button>`,
        ]),
      ) +
      '<p>Modifie les autres recettes et les dépenses de chaque période. Pour retirer une hypothèse, saisis 0.</p>',
  )
}

function render() {
  page = location.hash.slice(1)
  if (!Object.hasOwn(tabs, page)) page = 'accueil'
  m = calculate(db, month, today)
  $('#tabs').innerHTML = Object.entries(tabs)
    .map(([k, v]) => `<a href="#${k}" ${page === k ? 'aria-current="page"' : ''}>${icon(k)}${v}</a>`)
    .join('')
  $('#title').textContent = page === 'accueil' ? 'Vue d’ensemble' : tabs[page]
  $('#month').innerHTML =
    `<button aria-label="Mois précédent" data-month="-1" ${month === '2000-01' ? 'disabled' : ''}>${icon('left')}</button>
    <button data-period>${monthLabel(month)}</button>
    <button aria-label="Mois suivant" data-month="1" ${month === today.slice(0, 7) ? 'disabled' : ''}>${icon('right')}</button>`
  $('#view').innerHTML = {
    accueil: home,
    factures: finances,
    clients: ranking,
    projets: projects,
    devis: quotes,
    previsions: forecast,
  }[page]()
  $('#tabs [aria-current]').scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
function modal(title, html, submit, label = 'Enregistrer', danger = false) {
  form.innerHTML = `<div class="row"><h2 id="heading">${title}</h2><button type="button" data-close aria-label="Fermer">${icon('close')}</button></div>
    ${html}<div id="invalid" role="alert"></div>${submit ? `<div class="end"><button type="button" data-close>Annuler</button><button type="submit" class="${danger ? 'danger' : 'primary'}">${label}</button></div>` : ''}`
  form.onsubmit = (e) => {
    e.preventDefault()
    if (!submit) return
    const err = submit(Object.fromEntries(new FormData(form)))
    if (err) {
      $('#invalid').textContent = err
      return
    }
    dialog.close()
    save()
  }
  if (!dialog.open) dialog.showModal()
  form.querySelector('input,select')?.focus()
}
const field = (label, key, value, type = 'text', attrs = '') =>
  `<label>${label}<input required type="${type}" name="${key}" value="${esc(value)}" ${attrs}></label>`
const num = (label, key, value, max = 99999999) =>
  field(label, key, value / 100, 'number', `min="0" max="${max}" step="0.01"`)
const select = (label, key, value, options) =>
  `<label>${label}<select name="${key}" required>${options.map(([id, text]) => `<option value="${id}" ${value === id ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`
const chooseStatus = (r, list) =>
  select(
    'Statut',
    'status',
    r.status,
    list.map((x) => [x, x]),
  )
const cents = (v) => Math.round(Number(v) * 100)
function edit(kind, id) {
  const existing = db[kind].find((r) => r.id === id)
  const r = existing ?? { day: m.cutoff, issued: m.cutoff, due: shift(m.cutoff, 14) }
  let html = field(
    kind === 'clients' ? 'Nom du client' : kind === 'invoices' ? 'Numéro de facture' : 'Intitulé',
    'name',
    r.name ?? '',
    'text',
    'maxlength="60"',
  )
  if (kind !== 'clients') {
    const options = db.clients.map((c) => [c.id, c.name])
    if (['expenses', 'hours'].includes(kind)) options.unshift([0, 'Général'])
    if (!options.length) {
      modal(
        'Ajouter un client',
        '<p>Crée un client pour lui associer cette fiche.</p>' + addButton('clients'),
      )
      return
    }
    html += select('Client', 'client', r.client, options)
  }
  if (['invoices', 'expenses', 'quotes'].includes(kind)) html += num('Montant (€)', 'amount', r.amount || 0)
  const dates = `min="2000-01-01" max="${today}"`
  if (kind === 'invoices') {
    html +=
      field('Émission', 'issued', r.issued, 'date', dates) +
      field('Échéance', 'due', r.due, 'date', 'max="2100-12-31"') +
      select('Paiement', 'payment', r.paid ? 'paid' : 'pending', [
        ['pending', 'Non payée'],
        ['paid', 'Payée'],
      ]) +
      field('Encaissée le', 'paid', r.paid || m.cutoff, 'date', dates) +
      '<small>Une facture non payée passe en retard le lendemain de son échéance.</small>'
  }
  if (['hours', 'expenses', 'quotes'].includes(kind))
    html += field(
      { hours: 'Date de saisie', expenses: 'Payée le', quotes: 'Envoyé le' }[kind],
      'day',
      r.day,
      'date',
      dates,
    )
  if (kind === 'projects')
    html +=
      field('Échéance', 'due', r.due, 'date', 'min="2000-01-01" max="2100-12-31"') +
      chooseStatus(r, ['À faire', 'En cours', 'Terminé'])
  if (kind === 'quotes') html += chooseStatus(r, ['Envoyé', 'Accepté', 'Refusé'])
  if (kind === 'hours')
    html +=
      num('Durée (heures décimales)', 'time', r.time ?? 100, 744) +
      chooseStatus(r, ['Facturées', 'Non facturées'])
  modal(names[kind] + ' · ' + (existing ? 'modifier' : 'ajouter'), html, (v) => {
    v.name = v.name.trim()
    if (!v.name) return 'Indique un nom.'
    if (
      ['invoices', 'clients'].includes(kind) &&
      db[kind].some((x) => x.id !== id && x.name.toLowerCase() === v.name.toLowerCase())
    )
      return 'Ce nom ou numéro existe déjà.'
    if ('client' in v) v.client = Number(v.client)
    for (const k of ['amount', 'time']) if (k in v) v[k] = cents(v[k])
    if (kind === 'invoices') {
      if (v.payment === 'pending') v.paid = ''
      delete v.payment
      if (v.due < v.issued || (v.paid && v.paid < v.issued))
        return 'L’échéance et le paiement doivent suivre ou coïncider avec la date d’émission.'
    }
    if (existing) Object.assign(existing, v)
    else db[kind].push({ ...v, id: db[kind].reduce((n, x) => Math.max(n, x.id), 0) + 1 })
    if (v.day || v.paid) month = (v.day || v.paid).slice(0, 7)
    else if (v.issued > m.cutoff) month = v.issued.slice(0, 7)
  })
  if (kind === 'invoices') {
    const { payment, paid } = form.elements
    payment.onchange = () => {
      paid.disabled = paid.parentElement.hidden = payment.value !== 'paid'
    }
    payment.onchange()
  }
}
function remove(kind, id) {
  const r = db[kind].find((x) => x.id === id)
  const linked = Object.keys(names).filter((k) => k !== 'clients')
  const count =
    kind === 'clients' ? linked.reduce((a, k) => a + db[k].filter((x) => x.client === id).length, 0) : 0
  modal(
    'Confirmer la suppression',
    `<p>Supprimer « ${esc(r.name)} » ?</p>` +
      (count
        ? `<p class="red">Les ${count} éléments de ce client (factures, dépenses, heures, projets ou devis, tous mois confondus) seront également supprimés.</p>`
        : ''),
    () => {
      if (count) for (const k of linked) db[k] = db[k].filter((x) => x.client !== id)
      db[kind] = db[kind].filter((x) => x.id !== id)
    },
    count ? 'Tout supprimer' : 'Supprimer',
    true,
  )
}
function settings() {
  modal(
    'Réglages · ' + monthLabel(month),
    num('Objectif d’encaissements (€)', 'goal', m.prefs.goal) +
      num('Provision sur les encaissements (%)', 'rate', m.prefs.rate, 100) +
      '<small>Ces réglages concernent uniquement le mois sélectionné. Saisis 0 pour désactiver l’objectif.</small>',
    (v) => {
      db.settings[month] = { ...m.prefs, goal: cents(v.goal), rate: cents(v.rate) }
    },
  )
}
function plan(i) {
  const row = m.forecast[i]
  modal(
    'Prévision · mois ' + (i + 1),
    `<p>${period(row)}<br>${money(row.expected)} déjà prévus sur factures.</p>` +
      num('Recettes hors factures déjà prévues (€)', 'extra', row.extra) +
      num('Dépenses estimées (€)', 'costs', row.cost),
    (v) => {
      db.settings[month] = m.prefs
      for (const k of ['extra', 'costs']) m.prefs[k][i] = cents(v[k])
    },
  )
}
function add() {
  const types = { factures: ['invoices', 'expenses'], projets: ['projects', 'hours'] }[page]
  if (!types && mainTypes[page]) return edit(mainTypes[page])
  modal('Ajouter', `<div class="choices">${(types || Object.keys(names)).map(addButton).join('')}</div>`)
}
$('#add').onclick = add
$('#reset').onclick = () =>
  modal(
    'Réinitialiser la démo',
    '<p>Remplacer toutes les données freelance enregistrées sur ce navigateur par les exemples de départ ?</p>',
    () => {
      today = iso(new Date())
      month = today.slice(0, 7)
      db = sample(today)
      warn('')
    },
    'Réinitialiser',
    true,
  )
$('#space').onchange = (e) => {
  if (e.target.selectedIndex) {
    e.target.selectedIndex = 0
    location.href = 'revendeur.html'
  }
}
$('#pdf').onclick = async (e) => {
  const button = e.currentTarget,
    snapshot = structuredClone(m)
  button.disabled = true
  try {
    const { download } = await import('./report.js')
    await download(snapshot)
  } catch (err) {
    console.error(err)
    warn('Le PDF n’a pas pu être créé. Recharge la page et réessaie.')
  } finally {
    button.disabled = false
  }
}
for (const id of ['pdf', 'add', 'reset']) $('#' + id).insertAdjacentHTML('afterbegin', icon(id))
document.addEventListener('click', (event) => {
  const el = event.target.closest('button')
  if (!el) return
  const d = el.dataset
  if ('close' in d) dialog.close()
  if (d.edit) edit(d.edit, Number(d.id))
  if (d.del) remove(d.del, Number(d.id))
  if ('settings' in d) settings()
  if ('plan' in d) plan(Number(d.plan))
  if ('month' in d) {
    month = plusMonths(month + '-01', Number(d.month)).slice(0, 7)
    save()
  }
  if ('period' in d)
    modal(
      'Afficher un mois',
      field('Mois', 'month', month, 'month', `min="2000-01" max="${today.slice(0, 7)}"`),
      (v) => {
        if (!/^\d{4}-(0[1-9]|1[012])$/.test(v.month) || v.month < '2000-01' || v.month > today.slice(0, 7))
          return 'Choisis un mois valide.'
        month = v.month
      },
      'Afficher',
    )
  if (d.go) {
    focusHours = d.go === 'temps'
    location.hash = focusHours ? 'projets' : d.go
  }
})
window.addEventListener('hashchange', () => {
  render()
  if (focusHours && page === 'projets') $('#temps').scrollIntoView()
  else window.scrollTo(0, 0)
  focusHours = false
})
function refreshDay() {
  const now = iso(new Date())
  if (now === today || dialog.open) return
  if (month === today.slice(0, 7)) month = now.slice(0, 7)
  today = now
  render()
}
window.addEventListener('focus', refreshDay)
setInterval(refreshDay, 60000)
render()
