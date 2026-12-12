import * as XLSX from 'xlsx'
import type { AuctionState, Id, Player, Tournament } from './types'

type Players = Record<Id, Player>
type Label = (key: string) => string

/** Header, then every player by team (captain first, then dearest first), then everyone not sold. */
export function resultsRows(t: Tournament, players: Players, state: AuctionState, label: Label): string[][] {
  const extra = (pid: Id) => t.columns.map((c) => players[pid]?.fields[c] ?? '')
  const rows = [[label('results.team'), label('results.player'), label('results.price'), ...t.columns]]
  for (const team of t.teams) {
    const bought = [...state.teams[team.id].players]
      .sort((a, b) => Number(b.id === team.captainId) - Number(a.id === team.captainId) || b.price - a.price)
    for (const p of bought) rows.push([team.name, players[p.id]?.name ?? '', String(p.price), ...extra(p.id)])
  }
  for (const pid of [...state.unsold, ...state.queue]) rows.push([label('results.unsold'), players[pid]?.name ?? '', '', ...extra(pid)])
  return rows
}

const formulaStart = /^[=+\-@\t\r]/

/** One sheet or one CSV. Text stays text in Excel; CSV cells that Excel would run as formulas get a leading '. */
export function resultsFile(rows: string[][], kind: 'xlsx' | 'csv', title: string): Blob {
  if (kind === 'csv') {
    const safe = rows.map((r) => r.map((c) => (formulaStart.test(c) ? `'${c}` : c)))
    const csv = XLSX.utils.sheet_to_csv(XLSX.utils.aoa_to_sheet(safe))
    return new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
  }
  const cells = rows.map((r, i) => r.map((c, j) => (i > 0 && j === 2 && c !== '' ? Number(c) : c)))
  const wb = XLSX.utils.book_new()
  const name = title.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Results'
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cells), name)
  const data = XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
  return new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

export function topBuys(t: Tournament, players: Players, state: AuctionState, n = 10) {
  const captains = new Set(t.teams.map((x) => x.captainId))
  return t.teams
    .flatMap((team) => state.teams[team.id].players.map((p) => ({ name: players[p.id]?.name ?? '', team: team.name, price: p.price, id: p.id })))
    .filter((b) => !captains.has(b.id))
    .sort((a, b) => b.price - a.price)
    .slice(0, n)
    .map(({ name, team, price }) => ({ name, team, price }))
}
