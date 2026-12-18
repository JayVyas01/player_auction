import type { AuctionState, Id, Player, Refusal, RefusalCode, Step, Tournament } from './types'

type Players = Record<Id, Player>
type Result = { steps: Step[]; state: AuctionState }

export const isRefusal = (x: unknown): x is Refusal =>
  typeof x === 'object' && x !== null && 'error' in x

const refuse = (error: RefusalCode): Refusal => ({ error })

/** State before any step: upfront captains already sit in their teams. */
export function initialState(t: Tournament): AuctionState {
  const upfront = t.rules.captainMode === 'upfront'
  const teams = Object.fromEntries(t.teams.map((team) => {
    const captain = upfront && team.captainId ? [{ id: team.captainId, price: team.captainPrice }] : []
    return [team.id, { players: captain, purse: t.rules.budget - (captain[0]?.price ?? 0) }]
  }))
  return { started: false, ended: false, round: 1, queue: [], unsold: [], teams }
}

/** One step applied to a state. Never mutates `s`. */
export function apply(t: Tournament, players: Players, s: AuctionState, step: Step): AuctionState | Refusal {
  if (step.t === 'start') {
    return s.started ? refuse('alreadyStarted') : { ...s, started: true, queue: [...step.queue] }
  }
  if (!s.started) return refuse('notStarted')
  if (s.ended) return refuse('ended')

  const next = structuredClone(s)
  switch (step.t) {
    case 'sold': {
      if (step.player !== s.queue[0]) return refuse('notCurrent')
      const team = next.teams[step.team]
      if (!team) return refuse('unknownTeam')
      if (team.players.length >= t.rules.maxSquad) return refuse('squadFull')
      if (step.price < (players[step.player]?.basePrice ?? t.rules.basePrice)) return refuse('belowBase')
      if (step.price > team.purse) return refuse('overPurse')
      next.queue.shift()
      team.players.push({ id: step.player, price: step.price })
      team.purse -= step.price
      next.unsold = next.unsold.filter((id) => id !== step.player)
      return next
    }
    case 'unsold':
      if (step.player !== s.queue[0]) return refuse('notCurrent')
      next.queue.shift()
      if (!next.unsold.includes(step.player)) next.unsold.push(step.player)
      return next
    case 'newRound':
      if (s.queue.length) return refuse('queueNotEmpty')
      if (!s.unsold.length) return refuse('nothingUnsold')
      return { ...next, round: s.round + 1, queue: [...step.queue], unsold: [] }
    case 'addPlayer':
      next.queue.push(step.player)
      return next
    case 'end':
      return { ...next, ended: true }
  }
}

/** Rebuild the state from the log; stops at the first step that is refused. */
export function replay(t: Tournament, players: Players, steps: Step[]): { state: AuctionState; refusal?: Refusal } {
  let state = initialState(t)
  for (const [index, step] of steps.entries()) {
    const next = apply(t, players, state, step)
    if (isRefusal(next)) return { state, refusal: { ...next, index } }
    state = next
  }
  return { state }
}

export function append(t: Tournament, players: Players, steps: Step[], step: Step): Result | Refusal {
  const { state } = replay(t, players, steps)
  const next = apply(t, players, state, step)
  return isRefusal(next) ? next : { steps: [...steps, step], state: next }
}

export function undo(t: Tournament, players: Players, steps: Step[]): Result {
  const rest = steps.slice(0, -1)
  return { steps: rest, state: replay(t, players, rest).state }
}

/** Change the team and price of an earlier sale; refused if any step after it would break. */
export function editSale(t: Tournament, players: Players, steps: Step[], index: number, team: Id, price: number): Result | Refusal {
  const old = steps[index]
  if (old?.t !== 'sold') return refuse('notASale')
  const edited = steps.with(index, { ...old, team, price })
  const { state, refusal } = replay(t, players, edited)
  return refusal ?? { steps: edited, state }
}
