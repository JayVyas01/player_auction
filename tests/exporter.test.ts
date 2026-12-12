import { expect, test } from 'vitest'
import * as XLSX from 'xlsx'
import { resultsFile, resultsRows, topBuys } from '../src/lib/exporter'
import { replay } from '../src/lib/rules'
import type { Player, Step, Tournament } from '../src/lib/types'

const T: Tournament = {
  id: 't', name: 'Cup: 2026 / Finals?', columns: ['Role'], createdAt: 0, order: { kind: 'file' },
  rules: { maxSquad: 5, budget: 10000, basePrice: 1000, captainMode: 'upfront' },
  teams: [{ id: 'B', name: 'Lions', captainId: 'c2', captainPrice: 0 }, { id: 'A', name: 'Tigers', captainId: 'c1', captainPrice: 0 }],
}
const pl = (id: string, name: string, role = ''): Player => ({ id, tournamentId: 't', seq: 0, name, fields: { Role: role } })
const P = Object.fromEntries([
  pl('c1', 'Hardik'), pl('c2', 'Pratik'), pl('p1', 'रवि, पटेल', 'Batsman'), pl('p2', '=SUM(A1)', 'Bowler'),
  pl('p3', '0987', 'Keeper'), pl('p4', 'Amit', 'Bowler'),
].map((p) => [p.id, p]))
const steps: Step[] = [
  { t: 'start', queue: ['p1', 'p2', 'p3', 'p4'] },
  { t: 'sold', player: 'p1', team: 'A', price: 2000 },
  { t: 'sold', player: 'p2', team: 'A', price: 5000 },
  { t: 'sold', player: 'p3', team: 'B', price: 1500 },
  { t: 'unsold', player: 'p4' },
]
const state = replay(T, P, steps).state
const label = (k: string) => ({ 'results.team': 'Team', 'results.player': 'Player', 'results.price': 'Price', 'results.unsold': 'Unsold' })[k] ?? k
const rows = resultsRows(T, P, state, label)

test('rows are sorted by team order, captain first, then price high to low; unsold last', () => {
  expect(rows).toEqual([
    ['Team', 'Player', 'Price', 'Role'],
    ['Lions', 'Pratik', '0', ''],
    ['Lions', '0987', '1500', 'Keeper'],
    ['Tigers', 'Hardik', '0', ''],
    ['Tigers', '=SUM(A1)', '5000', 'Bowler'],
    ['Tigers', 'रवि, पटेल', '2000', 'Batsman'],
    ['Unsold', 'Amit', '', 'Bowler'],
  ])
})

test('in Excel, names like =SUM(A1) or 0987 stay text and prices are numbers', async () => {
  const wb = XLSX.read(await resultsFile(rows, 'xlsx', T.name).arrayBuffer())
  const sheet = wb.Sheets[wb.SheetNames[0]]
  expect(sheet.B5).toMatchObject({ t: 's', v: '=SUM(A1)' })
  expect(sheet.B5.f).toBeUndefined()
  expect(sheet.B3).toMatchObject({ t: 's', v: '0987' })
  expect(sheet.C3).toMatchObject({ t: 'n', v: 1500 })
})

test('an awkward tournament name still gives a valid sheet name', async () => {
  const wb = XLSX.read(await resultsFile(rows, 'xlsx', T.name).arrayBuffer())
  expect(wb.SheetNames[0]).not.toMatch(/[\\/?*[\]:]/)
  expect(wb.SheetNames[0].length).toBeLessThanOrEqual(31)
})

test('CSV starts with a BOM, keeps Hindi text and commas, and defuses formulas', async () => {
  const blob = resultsFile(rows, 'csv', T.name)
  expect([...new Uint8Array(await blob.arrayBuffer()).slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]) // UTF-8 BOM
  const csv = await blob.text()
  expect(csv).toContain('"रवि, पटेल"')
  expect(csv).toContain("'=SUM(A1)")
})

test('top buys: highest first, at most n, captains excluded', () => {
  expect(topBuys(T, P, state, 2)).toEqual([
    { name: '=SUM(A1)', team: 'Tigers', price: 5000 },
    { name: 'रवि, पटेल', team: 'Tigers', price: 2000 },
  ])
})
