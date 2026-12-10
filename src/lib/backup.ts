import type { Id, Player, Step, Tournament } from './types'

interface StoredPlayer extends Omit<Player, 'photo'> { photo?: { type: string; data: string } }
interface Backup { v: 1; tournament: Tournament; players: StoredPlayer[]; steps: Step[] }

const toBase64 = async (b: Blob) => {
  let s = ''
  for (const byte of new Uint8Array(await b.arrayBuffer())) s += String.fromCharCode(byte)
  return btoa(s)
}
const fromBase64 = (data: string, type: string) =>
  new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type })

/** The whole tournament as one text file, photos included. */
export async function toBackup(t: Tournament, players: Player[], steps: Step[]): Promise<string> {
  const stored = await Promise.all(players.map(async ({ photo, ...p }) =>
    photo ? { ...p, photo: { type: photo.type, data: await toBase64(photo) } } : p))
  return JSON.stringify({ v: 1, tournament: t, players: stored, steps } satisfies Backup)
}

/** Reads a backup as a new tournament with fresh ids, so it never overwrites one already on the device. */
export async function fromBackup(text: string): Promise<{ t: Tournament; players: Player[]; steps: Step[] }> {
  let b: Backup
  try { b = JSON.parse(text) } catch { throw new Error('badBackup') }
  if (b?.v !== 1 || !b.tournament?.teams || !Array.isArray(b.players) || !Array.isArray(b.steps)) throw new Error('badBackup')

  const tid = crypto.randomUUID()
  const ids = new Map<Id, Id>(b.players.map((p) => [p.id, crypto.randomUUID()]))
  const id = (old: Id) => ids.get(old) ?? old

  const t = { ...b.tournament, id: tid, teams: b.tournament.teams.map((x) => x.captainId ? { ...x, captainId: id(x.captainId) } : x) }
  const players = b.players.map(({ photo, ...p }) => ({
    ...p, id: id(p.id), tournamentId: tid, ...(photo && { photo: fromBase64(photo.data, photo.type) }),
  }))
  const steps = b.steps.map((s): Step => {
    if (s.t === 'start' || s.t === 'newRound') return { ...s, queue: s.queue.map(id) }
    if (s.t === 'sold' || s.t === 'unsold' || s.t === 'addPlayer') return { ...s, player: id(s.player) }
    return s
  })
  return { t, players, steps }
}
