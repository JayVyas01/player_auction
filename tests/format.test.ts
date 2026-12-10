import { expect, test } from 'vitest'
import { money, parseAmount } from '../src/lib/format'

test('money uses Indian grouping', () => {
  expect(money(100000)).toBe('1,00,000')
  expect(money(0)).toBe('0')
})

test('parseAmount reads common inputs', () => {
  expect(parseAmount('1,00,000')).toBe(100000)
  expect(parseAmount(' 500 ')).toBe(500)
  expect(parseAmount('2000.0')).toBe(2000)
  expect(parseAmount('२०००')).toBe(2000)
  expect(parseAmount('૨૦૦૦')).toBe(2000)
  expect(parseAmount(2000)).toBe(2000)
})

test('parseAmount refuses junk', () => {
  for (const s of ['', 'abc', '-5', '12.5', '1e3']) expect(parseAmount(s)).toBeNull()
  expect(parseAmount(12.5)).toBeNull()
})
