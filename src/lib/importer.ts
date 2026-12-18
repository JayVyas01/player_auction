import * as XLSX from 'xlsx'
import { parseAmount } from './format'
import type { Player } from './types'

export interface Sheet {
  headers: string[]
  rows: Record<string, string>[]
  /** Spreadsheet row number of rows[0], so problems can point at the row the user sees. */
  firstRow: number
}

/** First sheet of a CSV or Excel file; the header row is the first row with any text. */
export function readSheet(data: ArrayBuffer): Sheet {
  const wb = XLSX.read(data, { type: 'array', codepage: 65001 })
  const grid = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '', blankrows: true })
  const cells = grid.map((row) => row.map((c) => String(c ?? '').trim()))
  const top = Math.max(0, cells.findIndex((row) => row.some(Boolean)))

  const seen = new Set<string>()
  const headers = (cells[top] ?? []).map((h, i) => {
    let name = h || `Column ${i + 1}`
    for (let n = 2; seen.has(name); n++) name = `${h || `Column ${i + 1}`} ${n}`
    seen.add(name)
    return name
  })
  const rows = cells.slice(top + 1).map((row) => Object.fromEntries(headers.map((h, i) => [h, row[i] ?? ''])))
  const used = headers.filter((h, i) => cells[top][i] || rows.some((r) => r[h]))
  return { headers: used, rows, firstRow: top + 2 }
}

export interface Mapping { name: string; photo?: string; basePrice?: string; show: string[] }
export type ImportedPlayer = Omit<Player, 'id' | 'tournamentId' | 'photo'>
export interface Problem { row: number; reason: 'noName' | 'badPrice' | 'duplicateName' }

export function mapRows(rows: Record<string, string>[], mapping: Mapping, firstRow = 2): { players: ImportedPlayer[]; problems: Problem[] } {
  const players: ImportedPlayer[] = []
  const problems: Problem[] = []
  const names = new Set<string>()

  rows.forEach((r, i) => {
    const row = firstRow + i
    if (!Object.values(r).some(Boolean)) return
    const name = r[mapping.name]?.trim()
    if (!name) return void problems.push({ row, reason: 'noName' })

    if (names.has(name.toLowerCase())) problems.push({ row, reason: 'duplicateName' })
    names.add(name.toLowerCase())

    const p: ImportedPlayer = { seq: players.length, name, fields: Object.fromEntries(mapping.show.map((c) => [c, r[c] ?? ''])) }
    const price = mapping.basePrice && r[mapping.basePrice]
    if (price) {
      const amount = parseAmount(price)
      if (amount === null) problems.push({ row, reason: 'badPrice' })
      else p.basePrice = amount
    }
    const photo = mapping.photo && r[mapping.photo]
    if (photo) p.photoUrl = photo
    players.push(p)
  })
  return { players, problems }
}

/** Players from a new import; one already known by name keeps its id (so captains stay) and its photo if the link is the same. */
export function keepKnown(imported: ImportedPlayer[], old: Player[], tournamentId: string): Player[] {
  const left = [...old]
  return imported.map((p) => {
    const i = left.findIndex((o) => o.name.toLowerCase() === p.name.toLowerCase())
    const known = i < 0 ? undefined : left.splice(i, 1)[0]
    return { ...p, id: known?.id ?? crypto.randomUUID(), tournamentId, photo: known?.photoUrl === p.photoUrl ? known?.photo : undefined }
  })
}
