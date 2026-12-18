export type Id = string

export interface Rules {
  maxSquad: number
  budget: number
  basePrice: number
  bidStep?: number
  captainMode: 'upfront' | 'auction'
}

export type OrderRule =
  | { kind: 'file' }
  | { kind: 'random' }
  | { kind: 'column'; column: string; dir: 'asc' | 'desc'; shuffleWithin: boolean }

export interface Team { id: Id; name: string; captainId?: Id; captainPrice: number }

export interface Tournament {
  id: Id
  name: string
  rules: Rules
  order: OrderRule
  columns: string[]
  teams: Team[]
  createdAt: number
}

export interface Player {
  id: Id
  tournamentId: Id
  seq: number
  name: string
  basePrice?: number
  photoUrl?: string
  photo?: Blob
  fields: Record<string, string>
}

export type Step =
  | { t: 'start'; queue: Id[] }
  | { t: 'sold'; player: Id; team: Id; price: number }
  | { t: 'unsold'; player: Id }
  | { t: 'newRound'; queue: Id[] }
  | { t: 'addPlayer'; player: Id }
  | { t: 'end' }

export interface TeamState { players: { id: Id; price: number }[]; purse: number }

export interface AuctionState {
  started: boolean
  ended: boolean
  round: number
  queue: Id[]
  unsold: Id[]
  teams: Record<Id, TeamState>
}

export type RefusalCode =
  | 'notStarted' | 'alreadyStarted' | 'ended' | 'notCurrent' | 'unknownTeam'
  | 'belowBase' | 'overPurse' | 'squadFull' | 'queueNotEmpty' | 'nothingUnsold' | 'notASale'

export interface Refusal { error: RefusalCode; index?: number }
