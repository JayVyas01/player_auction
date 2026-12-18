import { expect, test } from 'vitest'
import en from '../src/lib/locales/en.json'
import hi from '../src/lib/locales/hi.json'
import gu from '../src/lib/locales/gu.json'
import { i18n, t } from '../src/lib/i18n.svelte'

test('all locales have the same keys as English', () => {
  const keys = (o: object) => Object.keys(o).sort()
  expect(keys(hi)).toEqual(keys(en))
  expect(keys(gu)).toEqual(keys(en))
})

test('t follows the chosen language and fills params', () => {
  i18n.lang = 'hi'
  expect(t('home.title')).toBe(hi['home.title'])
  i18n.lang = 'en'
  expect(t('auction.playerOf', { n: 3, total: 40 })).toBe('Player 3 of 40')
})

test('t falls back to the key when it is unknown', () => {
  expect(t('no.such.key')).toBe('no.such.key')
})
