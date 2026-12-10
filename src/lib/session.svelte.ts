import { getLog, getPlayers, getTournament, saveLog, savePlayers, saveTournament } from './db'
import { buildQueue } from './order'
import { append, editSale, isRefusal, replay, undo } from './rules'
import type { Id, Player, Refusal, Step, Tournament } from './types'

/** One open tournament: its data, its derived auction state, and every action screens can take. */
export class Session {
  t: Tournament = $state()!
  players: Record<Id, Player> = $state({})
  steps: Step[] = $state([])
  /** True when another window saved first; the screen asks the user to reload. */
  stale = $state(false)
  state = $derived(replay(this.t, this.players, this.steps).state)
  playerList = $derived(Object.values(this.players).sort((a, b) => a.seq - b.seq))

  #rev = 0
  #channel: BroadcastChannel

  constructor(t: Tournament, players: Player[], log: { steps: Step[]; rev: number }) {
    this.#load(t, players, log)
    this.#channel = new BroadcastChannel('auction-' + t.id)
    this.#channel.onmessage = () => this.reload()
  }

  #load(t: Tournament, players: Player[], log: { steps: Step[]; rev: number }) {
    this.t = t
    this.players = Object.fromEntries(players.map((p) => [p.id, p]))
    this.steps = log.steps
    this.#rev = log.rev
    this.stale = false
  }

  async reload() {
    const t = await getTournament(this.t.id)
    if (t) this.#load(t, await getPlayers(t.id), await getLog(t.id))
  }

  close() { this.#channel.close() }

  async #commit(result: { steps: Step[] } | Refusal): Promise<Refusal | undefined> {
    if (isRefusal(result)) return result
    try {
      this.#rev = await saveLog(this.t.id, $state.snapshot(result.steps) as Step[], this.#rev)
    } catch (e) {
      if ((e as Error).message !== 'stale') throw e
      this.stale = true
      return
    }
    this.steps = result.steps
    this.#channel.postMessage('changed')
  }

  act = (step: Step) => this.#commit(append(this.t, this.players, this.steps, step))
  undo = () => this.#commit(undo(this.t, this.players, this.steps))
  editSale = (index: number, team: Id, price: number) =>
    this.#commit(editSale(this.t, this.players, this.steps, index, team, price))

  start() {
    const captains = this.t.rules.captainMode === 'upfront' ? new Set(this.t.teams.map((x) => x.captainId)) : new Set()
    const pool = this.playerList.filter((p) => !captains.has(p.id))
    return this.act({ t: 'start', queue: buildQueue(pool, this.t.order) })
  }

  newRound() {
    const unsold = this.state.unsold.map((id) => this.players[id])
    return this.act({ t: 'newRound', queue: buildQueue(unsold, this.t.order) })
  }

  async addPlayer(p: Player) {
    await this.savePlayers([p])
    return this.act({ t: 'addPlayer', player: p.id })
  }

  async saveTournament() {
    await saveTournament($state.snapshot(this.t) as Tournament)
    this.#channel.postMessage('changed')
  }

  async savePlayers(ps: Player[]) {
    await savePlayers(ps.map((p) => $state.snapshot(p) as Player))
    for (const p of ps) this.players[p.id] = p
    this.#channel.postMessage('changed')
  }
}

export async function openSession(id: Id): Promise<Session | undefined> {
  const t = await getTournament(id)
  return t && new Session(t, await getPlayers(id), await getLog(id))
}

/** For screens: opens the tournament for as long as the screen is shown. */
export function useSession(id: () => Id) {
  const box: { s?: Session; missing: boolean } = $state({ missing: false })
  $effect(() => {
    let alive = true
    let opened: Session | undefined
    openSession(id()).then((s) => {
      if (!alive) return s?.close()
      opened = s
      box.s = s
      box.missing = !s
    })
    return () => { alive = false; opened?.close() }
  })
  return box
}
