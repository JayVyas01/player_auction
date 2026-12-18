import { expect, test } from 'vitest'
import { newTournament, problems, statusOf } from '../src/lib/tournaments'

test('status follows the log', () => {
  expect(statusOf([])).toBe('setup')
  expect(statusOf([{ t: 'start', queue: [] }])).toBe('live')
  expect(statusOf([{ t: 'start', queue: [] }, { t: 'end' }])).toBe('done')
})

test('a new tournament has sensible defaults', () => {
  const t = newTournament()
  expect(t.rules).toEqual({ maxSquad: 15, budget: 100000, basePrice: 2000, captainMode: 'upfront' })
  expect(t.order).toEqual({ kind: 'file' })
})

test('setup problems name what is missing before the auction can start', () => {
  const t = newTournament()
  expect(problems(t, 0)).toEqual(['setup.needName', 'setup.needTeams', 'setup.needPlayers'])
  t.name = 'Cup'
  t.teams = [{ id: 'a', name: 'Tigers', captainPrice: 0 }, { id: 'b', name: 'tigers ', captainId: 'p1', captainPrice: 0 }]
  expect(problems(t, 5)).toEqual(['setup.sameTeamName', 'setup.needCaptain'])
  t.rules.basePrice = 200000
  t.rules.captainMode = 'auction'
  t.teams[1].name = 'Lions'
  expect(problems(t, 5)).toEqual(['setup.baseOverBudget'])
})
