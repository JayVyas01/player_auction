import type { Id, OrderRule, Player } from './types'

function shuffle<T>(items: T[], rand: () => number): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const isNumber = (v: string) => v !== '' && !isNaN(Number(v))

/** Numbers as numbers and before text; text in natural order. */
function compare(a: string, b: string): number {
  if (isNumber(a) && isNumber(b)) return Number(a) - Number(b)
  if (isNumber(a) !== isNumber(b)) return isNumber(a) ? -1 : 1
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
}

/** The order players come up in. Pass only the players that should be in the queue. */
export function buildQueue(players: Player[], rule: OrderRule, rand: () => number = Math.random): Id[] {
  const inFileOrder = [...players].sort((a, b) => a.seq - b.seq)
  if (rule.kind === 'file') return inFileOrder.map((p) => p.id)
  if (rule.kind === 'random') return shuffle(inFileOrder, rand).map((p) => p.id)

  const value = (p: Player) => (p.fields[rule.column] ?? '').trim()
  const blanks = inFileOrder.filter((p) => !value(p))
  const sign = rule.dir === 'asc' ? 1 : -1
  const sorted = inFileOrder.filter(value).sort((a, b) => sign * compare(value(a), value(b)))

  if (!rule.shuffleWithin) return [...sorted, ...blanks].map((p) => p.id)
  const groups = new Map<string, Player[]>()
  for (const p of sorted) groups.set(value(p).toLowerCase(), [...(groups.get(value(p).toLowerCase()) ?? []), p])
  return [...groups.values(), blanks].flatMap((g) => shuffle(g, rand)).map((p) => p.id)
}
