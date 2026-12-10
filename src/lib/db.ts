import { Dexie, type EntityTable } from 'dexie'
import type { Id, Player, Step, Tournament } from './types'

// Callers pass plain objects: Svelte state proxies cannot be stored (use $state.snapshot).

interface Log { tournamentId: Id; steps: Step[]; rev: number }

const db = new Dexie('player-auction') as Dexie & {
  tournaments: EntityTable<Tournament, 'id'>
  players: EntityTable<Player, 'id'>
  logs: EntityTable<Log, 'tournamentId'>
}
db.version(1).stores({ tournaments: 'id', players: 'id, tournamentId', logs: 'tournamentId' })

export const listTournaments = () => db.tournaments.orderBy('id').toArray()
export const getTournament = (id: Id) => db.tournaments.get(id)
export const saveTournament = (t: Tournament) => db.tournaments.put(t)
export const getPlayers = (tid: Id) => db.players.where({ tournamentId: tid }).sortBy('seq')
export const savePlayers = (ps: Player[]) => db.players.bulkPut(ps)
export const deletePlayer = (id: Id) => db.players.delete(id)

export const deleteTournament = (id: Id) =>
  db.transaction('rw', db.tournaments, db.players, db.logs, async () => {
    await db.tournaments.delete(id)
    await db.players.where({ tournamentId: id }).delete()
    await db.logs.delete(id)
  })

export async function getLog(tid: Id): Promise<{ steps: Step[]; rev: number }> {
  const log = await db.logs.get(tid)
  return { steps: log?.steps ?? [], rev: log?.rev ?? 0 }
}

/** Writes the log only if nobody else saved since `rev` was read; returns the new revision. */
export const saveLog = (tid: Id, steps: Step[], rev: number) =>
  db.transaction('rw', db.logs, async () => {
    if ((await getLog(tid)).rev !== rev) throw new Error('stale')
    await db.logs.put({ tournamentId: tid, steps, rev: rev + 1 })
    return rev + 1
  })
