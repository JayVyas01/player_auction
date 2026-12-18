import type { Step, Tournament } from './types'

export type Status = 'setup' | 'live' | 'done'

export function statusOf(steps: Step[]): Status {
  if (!steps.some((s) => s.t === 'start')) return 'setup'
  return steps.at(-1)?.t === 'end' ? 'done' : 'live'
}

export const newTournament = (): Tournament => ({
  id: crypto.randomUUID(),
  name: '',
  rules: { maxSquad: 15, budget: 100000, basePrice: 2000, captainMode: 'upfront' },
  order: { kind: 'file' },
  columns: [],
  teams: [],
  createdAt: Date.now(),
})

/** Translation keys for everything that stops the auction from starting; empty when ready. */
export function problems(t: Tournament, playerCount: number): string[] {
  const out: string[] = []
  const { rules, teams } = t
  if (!t.name.trim()) out.push('setup.needName')
  if (!(rules.budget > 0) || !(rules.maxSquad > 0)) out.push('setup.needRules')
  if (rules.basePrice > rules.budget) out.push('setup.baseOverBudget')
  if (teams.length < 2) out.push('setup.needTeams')
  if (teams.some((x) => !x.name.trim())) out.push('setup.teamNeedsName')
  const names = teams.map((x) => x.name.trim().toLowerCase())
  if (new Set(names).size < names.length) out.push('setup.sameTeamName')
  if (rules.captainMode === 'upfront' && teams.some((x) => !x.captainId)) out.push('setup.needCaptain')
  if (!playerCount) out.push('setup.needPlayers')
  return out
}
