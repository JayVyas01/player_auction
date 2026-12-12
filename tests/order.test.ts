import { expect, test } from 'vitest'
import { buildQueue } from '../src/lib/order'
import type { Player } from '../src/lib/types'

const p = (id: string, seq: number, fields: Record<string, string> = {}): Player =>
  ({ id, tournamentId: 't', seq, name: id, fields })

/** A fixed "random" source: Fisher–Yates always swaps with the first slot (reverses a pair). */
const reverse = () => 0

test('file order follows seq', () => {
  expect(buildQueue([p('b', 2), p('a', 1), p('c', 3)], { kind: 'file' })).toEqual(['a', 'b', 'c'])
})

test('random uses rand and keeps every player once', () => {
  const players = [p('a', 1), p('b', 2), p('c', 3), p('d', 4)]
  const q = buildQueue(players, { kind: 'random' }, reverse)
  expect(q).not.toEqual(['a', 'b', 'c', 'd'])
  expect([...q].sort()).toEqual(['a', 'b', 'c', 'd'])
})

const ages = [p('ten', 1, { Age: '10' }), p('nine', 2, { Age: '9' }), p('blank', 3, { Age: '' }), p('text', 4, { Age: 'x' }), p('none', 5)]

test('column asc sorts numbers as numbers and puts blanks last', () => {
  expect(buildQueue(ages, { kind: 'column', column: 'Age', dir: 'asc', shuffleWithin: false }))
    .toEqual(['nine', 'ten', 'text', 'blank', 'none'])
})

test('column desc keeps blanks last', () => {
  expect(buildQueue(ages, { kind: 'column', column: 'Age', dir: 'desc', shuffleWithin: false }))
    .toEqual(['text', 'ten', 'nine', 'blank', 'none'])
})

test('shuffleWithin shuffles inside each group only', () => {
  const graded = [p('a1', 1, { Grade: 'A' }), p('b1', 2, { Grade: 'B' }), p('a2', 3, { Grade: 'A' }), p('b2', 4, { Grade: 'B' })]
  expect(buildQueue(graded, { kind: 'column', column: 'Grade', dir: 'asc', shuffleWithin: true }, reverse))
    .toEqual(['a2', 'a1', 'b2', 'b1'])
})

test('same values keep file order when not shuffled', () => {
  const graded = [p('a2', 2, { Grade: 'A' }), p('a1', 1, { Grade: 'A' })]
  expect(buildQueue(graded, { kind: 'column', column: 'Grade', dir: 'asc', shuffleWithin: false })).toEqual(['a1', 'a2'])
})
