import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { deleteTournament, getLog, getPlayers, getTournament, saveLog, savePlayers, saveTournament } from '../src/lib/db'
import type { Tournament } from '../src/lib/types'

const T: Tournament = {
  id: 't1', name: 'Cup', columns: [], createdAt: 0, order: { kind: 'file' }, teams: [],
  rules: { maxSquad: 11, budget: 100000, basePrice: 2000, captainMode: 'upfront' },
}

test('saveLog refuses a stale revision', async () => {
  const r1 = await saveLog('stale', [], 0)
  expect(r1).toBe(1)
  await expect(saveLog('stale', [], 0)).rejects.toThrow('stale')
  expect(await saveLog('stale', [{ t: 'end' }], r1)).toBe(2)
  expect(await getLog('stale')).toEqual({ steps: [{ t: 'end' }], rev: 2 })
})

test('an empty log reads as revision 0', async () => {
  expect(await getLog('nothing')).toEqual({ steps: [], rev: 0 })
})

test('deleteTournament removes its players and log', async () => {
  await saveTournament(T)
  await savePlayers([{ id: 'p1', tournamentId: 't1', seq: 1, name: 'A', fields: {} }])
  await saveLog('t1', [{ t: 'end' }], 0)
  await deleteTournament('t1')
  expect(await getTournament('t1')).toBeUndefined()
  expect(await getPlayers('t1')).toEqual([])
  expect(await getLog('t1')).toEqual({ steps: [], rev: 0 })
})
