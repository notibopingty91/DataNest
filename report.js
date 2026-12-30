import { money, percent, fmt, monthLabel, pretty, sum } from './model.js'
import './vendor/jspdf.umd.min.js'

// jsPDF's standard Helvetica uses WinAnsi spaces, unlike Intl's narrow non-breaking spaces.
const clean = (s) =>
  String(s)
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/−/g, '-')
const blue = '#135efa',
  ink = '#101f42',
  grey = '#50627b',
  red = '#bb293d'
export async function download(m) {
  const pdf = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4', compress: true })
  const client = (id) => m.clients.find((c) => c.id === id)?.name || 'Général'
  const title = 'Bilan mensuel · ' + monthLabel(m.month)
  pdf.setProperties({ title, author: 'Dashilo' })
  let y = 0
  function text(s, x, top, size = 10, bold = false, color = ink, align = 'left') {
    pdf
      .setFont('helvetica', bold ? 'bold' : 'normal')
      .setFontSize(size)
      .setTextColor(color)
    pdf.text(Array.isArray(s) ? s : clean(s), x, top, { align, lineHeightFactor: 1.28 })
  }
  function page() {
    if (y) pdf.addPage()
    text('Dashilo', 36, 44, 19, true, blue)
    text(title, 559, 43, 12, true, ink, 'right')
    pdf.setDrawColor('#dce5f1').line(36, 58, 559, 58)
    y = 82
  }
  function block(name, headers, widths, rows) {
    const header = () => {
      text(name, 36, y, 13, true)
      y += 10
      pdf.setFillColor('#edf3ff').rect(36, y, 523, 22, 'F')
      let x = 43
      headers.forEach((h, i) => {
        text(h, x, y + 14, 9, true, grey)
        x += widths[i]
      })
      y += 22
    }
    const prepared = rows.length ? rows : [['Aucune donnée']]
    for (const [index, row] of prepared.entries()) {
      pdf.setFont('helvetica', 'normal').setFontSize(10)
      const cells = row.map((s, i) => pdf.splitTextToSize(clean(s), widths[i] - 13))
      const height = Math.max(...cells.map((lines) => lines.length)) * 13 + 10
      if (y + height + (index === 0 ? 32 : 0) > 778) {
        page()
        header()
      } else if (index === 0) header()
      let x = 43
      cells.forEach((lines, i) => {
        text(lines, x, y + 14, 10, false, row[i] === 'En retard' ? red : ink)
        x += widths[i]
      })
      y += height
      pdf.setDrawColor('#e8edf4').line(36, y, 559, y)
    }
    y += 27
  }
  function note(s) {
    pdf.setFont('helvetica', 'normal').setFontSize(10)
    const lines = pdf.splitTextToSize(clean(s), 520)
    if (y + lines.length * 13 > 778) page()
    text(lines, 36, y, 10, false, grey)
    y += lines.length * 13 + 12
  }
  page()
  text('Situation au ' + pretty(m.cutoff), 36, y, 11, false, grey)
  y += 15
  const metrics = [
    ['Disponible', money(m.available)],
    ['Impayés', money(m.unpaid)],
    ['Progression', percent(m.progress)],
    ['Taux réel / h', m.hourly == null ? '—' : money(m.hourly)],
  ]
  metrics.forEach(([label, value], i) => {
    const x = 36 + i * 133
    pdf.setFillColor(i ? '#eef4ff' : blue).roundedRect(x, y, 124, 57, 7, 7, 'F')
    text(label, x + 9, y + 18, 10, false, i ? grey : '#ffffff')
    text(value, x + 9, y + 41, Math.min(15, 178 / clean(value).length), true, i ? ink : '#ffffff')
  })
  y += 83
  note(
    `Encaissé : ${money(m.revenue)}   /   Dépenses : ${money(m.spent)}   /   Provision (${percent(m.prefs.rate / 10000)}) : ${money(m.provision)}`,
  )
  note(
    `Objectif : ${money(m.prefs.goal)}   /   En retard : ${money(sum(m.late))}   /   Travail : ${fmt(m.time / 100)} h dont ${fmt(m.free / 100)} h non facturées`,
  )
  note(
    `Devis acceptés : ${m.accepted}   /   Refusés : ${m.refused}   /   En attente : ${m.quotes.length - m.accepted - m.refused}   /   Conversion : ${percent(m.conversion)}.`,
  )
  block(
    'Rentabilité par client',
    ['Client', 'Revenus', 'Dépenses', 'Bénéfice', 'Part'],
    [166, 91, 92, 95, 79],
    m.clients.map((c) => [c.name, money(c.income), money(c.cost), money(c.profit), percent(c.share)]),
  )
  note('Frais généraux hors classement : ' + money(m.general) + '.')
  for (const c of m.clients.filter((c) => c.share > 0.4))
    note('Dépendance : ' + c.name + ' représente ' + percent(c.share) + ' des encaissements.')
  block(
    'Trésorerie estimée sur trois mois',
    ['Période', 'À recevoir', 'Autres entrées', 'Dépenses', 'Provision', 'Solde cumulé'],
    [108, 77, 85, 80, 78, 95],
    m.forecast.map((r) => [
      pretty(r.from) + '\nau ' + pretty(r.until),
      money(r.expected),
      money(r.extra),
      money(r.cost),
      money(r.held),
      money(r.balance),
    ]),
  )
  note(
    'Solde de départ : disponible du mois. La projection exclut les retards et applique la provision aux entrées prévues.',
  )
  block(
    'Projets · toutes périodes',
    ['Projet', 'Client', 'Échéance', 'Statut'],
    [166, 134, 115, 108],
    m.projects.map((r) => [r.name, client(r.client), pretty(r.due), r.status]),
  )
  if (y > 500) page()
  block(
    'Factures encaissées et impayées',
    ['Référence', 'Client', 'Échéance', 'Paiement', 'Montant', 'Statut'],
    [90, 111, 85, 85, 78, 74],
    m.invoices.map((r) => [
      r.name,
      client(r.client),
      pretty(r.due),
      r.status === 'Payée' ? pretty(r.paid) : '—',
      money(r.amount),
      r.status,
    ]),
  )
  block(
    'Dépenses payées',
    ['Dépense', 'Client', 'Date', 'Montant'],
    [170, 148, 105, 100],
    m.expenses.map((r) => [r.name, client(r.client), pretty(r.day), money(r.amount)]),
  )
  block(
    'Temps de travail',
    ['Activité', 'Client', 'Saisie', 'Heures', 'Statut'],
    [136, 115, 91, 65, 116],
    m.hours.map((r) => [r.name, client(r.client), pretty(r.day), fmt(r.time / 100), r.status]),
  )
  block(
    'Devis du mois',
    ['Intitulé', 'Client', 'Envoi', 'Montant', 'Statut'],
    [135, 115, 91, 91, 91],
    m.quotes.map((r) => [r.name, client(r.client), pretty(r.day), money(r.amount), r.status]),
  )
  const count = pdf.getNumberOfPages()
  for (let i = 1; i <= count; i++) {
    pdf.setPage(i)
    pdf.setDrawColor('#dce5f1').line(36, 793, 559, 793)
    text('Démo : données fictives, estimations, pas un conseil comptable', 36, 811, 9, false, grey)
    text(i + ' / ' + count, 559, 811, 9, true, grey, 'right')
  }
  pdf.save('Dashilo-' + m.month + '.pdf')
}
