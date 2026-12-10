import { expect, test } from 'vitest'
import { fromBackup, toBackup } from '../src/lib/backup'
import type { Player, Step, Tournament } from '../src/lib/types'

const T: Tournament = {
  id: 'old', name: 'Cup', columns: ['Role'], createdAt: 1, order: { kind: 'file' },
  rules: { maxSquad: 11, budget: 100000, basePrice: 2000, captainMode: 'upfront' },
  teams: [{ id: 'A', name: 'Tigers', captainId: 'p1', captainPrice: 0 }],
}
const photo = new Blob([new Uint8Array([1, 2, 3, 250])], { type: 'image/jpeg' })
const P: Player[] = [
  { id: 'p1', tournamentId: 'old', seq: 0, name: 'रवि', fields: { Role: 'Batsman' }, photo },
  { id: 'p2', tournamentId: 'old', seq: 1, name: 'Amit', fields: { Role: 'Bowler' } },
]
const S: Step[] = [{ t: 'start', queue: ['p2'] }, { t: 'sold', player: 'p2', team: 'A', price: 3000 }]

test('backup round-trips tournament, players, photo bytes and log under new ids', async () => {
  const back = await fromBackup(await toBackup(T, P, S))
  const [p1, p2] = back.players.map((p) => p.id)
  expect(back.t.id).not.toBe('old')
  expect(p1).not.toBe('p1') // a restore next to the original must not overwrite its players
  expect(back.t).toEqual({ ...T, id: back.t.id, teams: [{ ...T.teams[0], captainId: p1 }] })
  expect(back.steps).toEqual([{ t: 'start', queue: [p2] }, { t: 'sold', player: p2, team: 'A', price: 3000 }])
  expect(back.players[1]).toEqual({ ...P[1], id: p2, tournamentId: back.t.id })
  const bytes = new Uint8Array(await back.players[0].photo!.arrayBuffer())
  expect([...bytes]).toEqual([1, 2, 3, 250])
  expect(back.players[0].photo!.type).toBe('image/jpeg')
})

test('restoring something that is not a backup throws badBackup', async () => {
  for (const junk of ['', 'hello', '{}', JSON.stringify({ v: 2, tournament: T, players: [], steps: [] })]) {
    await expect(fromBackup(junk)).rejects.toThrow('badBackup')
  }
})
