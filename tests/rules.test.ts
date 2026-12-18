import { expect, test } from 'vitest'
import { append, editSale, initialState, isRefusal, replay, undo } from '../src/lib/rules'
import type { Player, Step, Tournament } from '../src/lib/types'

const T: Tournament = {
  id: 't', name: 'Cup', columns: [], createdAt: 0, order: { kind: 'file' },
  rules: { maxSquad: 3, budget: 10000, basePrice: 2000, captainMode: 'upfront' },
  teams: [
    { id: 'A', name: 'Tigers', captainId: 'c1', captainPrice: 0 },
    { id: 'B', name: 'Lions', captainPrice: 0 },
  ],
}
const player = (id: string, basePrice?: number): Player =>
  ({ id, tournamentId: 't', seq: 0, name: id, basePrice, fields: {} })
const P = Object.fromEntries(['p1', 'p2', 'p4', 'c1'].map((id) => [id, player(id)]).concat([['p3', player('p3', 3000)]]))
const S: Step[] = [{ t: 'start', queue: ['p1', 'p2', 'p3', 'p4'] }]
const sold = (player: string, team: string, price: number): Step => ({ t: 'sold', player, team, price })
const unsold = (player: string): Step => ({ t: 'unsold', player })

/** Append steps one by one; fails the test on any refusal. */
function run(steps: Step[]) {
  let log: Step[] = []
  let r = { steps: log, state: initialState(T) }
  for (const s of steps) {
    const next = append(T, P, log, s)
    if (isRefusal(next)) throw new Error(`refused ${next.error} at ${JSON.stringify(s)}`)
    r = next
    log = next.steps
  }
  return r
}

test('upfront captain is in the team at no cost', () => {
  const s = initialState(T)
  expect(s.teams.A.players).toEqual([{ id: 'c1', price: 0 }])
  expect(s.teams.A.purse).toBe(10000)
  expect(s.teams.B.players).toEqual([])
})

test('a team can spend its whole purse', () => {
  expect(run([...S, sold('p1', 'B', 10000)]).state.teams.B.purse).toBe(0)
})

test('one over purse is refused', () => {
  expect(append(T, P, S, sold('p1', 'B', 10001))).toEqual({ error: 'overPurse' })
})

test('below base price is refused, and a player base price wins', () => {
  expect(append(T, P, S, sold('p1', 'B', 1999))).toEqual({ error: 'belowBase' })
  const { steps } = run([...S, unsold('p1'), unsold('p2')])
  expect(append(T, P, steps, sold('p3', 'B', 2500))).toEqual({ error: 'belowBase' })
})

test('a full squad is refused, counting the captain', () => {
  const { steps } = run([...S, sold('p1', 'A', 2000), sold('p2', 'A', 2000)])
  expect(append(T, P, steps, sold('p3', 'A', 3000))).toEqual({ error: 'squadFull' })
})

test('only the current player can be sold or marked unsold', () => {
  expect(append(T, P, S, sold('p2', 'B', 2000))).toEqual({ error: 'notCurrent' })
  expect(append(T, P, S, unsold('p2'))).toEqual({ error: 'notCurrent' })
})

test('unknown team is refused', () => {
  expect(append(T, P, S, sold('p1', 'Z', 2000))).toEqual({ error: 'unknownTeam' })
})

test('nothing but start is allowed before the auction starts, and start only once', () => {
  expect(append(T, P, [], unsold('p1'))).toEqual({ error: 'notStarted' })
  expect(append(T, P, S, S[0])).toEqual({ error: 'alreadyStarted' })
})

test('rounds: refused while players remain or when nothing is unsold', () => {
  expect(append(T, P, S, { t: 'newRound', queue: [] })).toEqual({ error: 'queueNotEmpty' })
  const { steps } = run([...S, sold('p1', 'B', 2000), sold('p2', 'B', 2000), sold('p3', 'B', 3000), sold('p4', 'A', 2000)])
  expect(append(T, P, steps, { t: 'newRound', queue: [] })).toEqual({ error: 'nothingUnsold' })
})

test('an unsold player can be sold in the next round', () => {
  const { state } = run([...S, unsold('p1'), sold('p2', 'B', 2000), sold('p3', 'B', 3000), sold('p4', 'A', 2000),
    { t: 'newRound', queue: ['p1'] }, sold('p1', 'A', 2000)])
  expect(state.round).toBe(2)
  expect(state.unsold).toEqual([])
  expect(state.teams.A.players.map((p) => p.id)).toEqual(['c1', 'p4', 'p1'])
})

test('undo across a round boundary restores round 1 with its unsold list', () => {
  const { steps } = run([...S, unsold('p1'), unsold('p2'), unsold('p3'), unsold('p4'),
    { t: 'newRound', queue: ['p1', 'p2', 'p3', 'p4'] }])
  const { state } = undo(T, P, steps)
  expect(state.round).toBe(1)
  expect(state.queue).toEqual([])
  expect(state.unsold).toEqual(['p1', 'p2', 'p3', 'p4'])
})

test('editing a sale updates both teams', () => {
  const { steps } = run([...S, sold('p1', 'B', 6000)])
  const r = editSale(T, P, steps, 1, 'A', 3000)
  if (isRefusal(r)) throw new Error(r.error)
  expect(r.state.teams.B.purse).toBe(10000)
  expect(r.state.teams.A.purse).toBe(7000)
})

test('an edit that breaks a later sale is refused', () => {
  const { steps } = run([...S, sold('p1', 'B', 6000), sold('p2', 'B', 4000)])
  expect(editSale(T, P, steps, 1, 'B', 7000)).toEqual({ error: 'overPurse', index: 2 })
  expect(editSale(T, P, steps, 0, 'B', 7000)).toEqual({ error: 'notASale' })
})

test('end blocks sales; undoing end allows them again', () => {
  const { steps } = run([...S, { t: 'end' }])
  expect(append(T, P, steps, sold('p1', 'B', 2000))).toEqual({ error: 'ended' })
  expect(append(T, P, undo(T, P, steps).steps, sold('p1', 'B', 2000))).not.toHaveProperty('error')
})

test('an added player joins the end of the queue', () => {
  const { state } = run([...S, { t: 'addPlayer', player: 'p9' }])
  expect(state.queue).toEqual(['p1', 'p2', 'p3', 'p4', 'p9'])
})

test('replaying the log gives the same state as building it live', () => {
  const live = run([...S, sold('p1', 'B', 2500), unsold('p2'), sold('p3', 'A', 3000), unsold('p4'),
    { t: 'newRound', queue: ['p4', 'p2'] }, sold('p4', 'B', 2000)])
  expect(replay(T, P, live.steps)).toEqual({ state: live.state })
})

test('undo on an empty log does nothing', () => {
  expect(undo(T, P, [])).toEqual({ steps: [], state: initialState(T) })
})
