import { expect, test } from 'vitest'
import * as XLSX from 'xlsx'
import { mapRows, readSheet, type Mapping, keepKnown } from '../src/lib/importer'
import type { Player } from '../src/lib/types'

const table = [
  ['Name', 'Role', 'Age', 'Photo', 'Base'],
  ['रवि पटेल', 'Batsman', '24', 'https://drive.google.com/file/d/abc/view', '3,000'],
  ['', '', '', '', ''],
  ['', 'Bowler', '30', '', ''],
  ['Amit', 'Bowler', '22', '', 'lots'],
  ['Amit', 'Keeper', '27', '', '2000'],
]

function file(type: 'csv' | 'xlsx'): ArrayBuffer {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(table), 'Players')
  if (type === 'xlsx') return XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
  return new TextEncoder().encode(XLSX.write(wb, { type: 'string', bookType: 'csv' })).buffer as ArrayBuffer
}

const mapping: Mapping = { name: 'Name', photo: 'Photo', basePrice: 'Base', show: ['Role'] }

test('reads CSV and Excel files the same way', () => {
  const csv = readSheet(file('csv'))
  expect(csv.headers).toEqual(['Name', 'Role', 'Age', 'Photo', 'Base'])
  expect(readSheet(file('xlsx'))).toEqual(csv)
  expect(csv.rows[0]).toEqual({ Name: 'रवि पटेल', Role: 'Batsman', Age: '24', Photo: 'https://drive.google.com/file/d/abc/view', Base: '3,000' })
})

test('blank rows are skipped without complaint', () => {
  const { players, problems } = mapRows(readSheet(file('xlsx')).rows, mapping)
  expect(players.map((p) => p.name)).toEqual(['रवि पटेल', 'Amit', 'Amit'])
  expect(problems.find((p) => p.row === 3)).toBeUndefined()
})

test('a row without a name is reported and not imported', () => {
  expect(mapRows(readSheet(file('xlsx')).rows, mapping).problems).toContainEqual({ row: 4, reason: 'noName' })
})

test('a bad base price is reported and the player keeps the default', () => {
  const { players, problems } = mapRows(readSheet(file('xlsx')).rows, mapping)
  expect(problems).toContainEqual({ row: 5, reason: 'badPrice' })
  expect(players[1].basePrice).toBeUndefined()
  expect(players[0].basePrice).toBe(3000)
})

test('duplicate names are imported and flagged', () => {
  const { players, problems } = mapRows(readSheet(file('xlsx')).rows, mapping)
  expect(players.filter((p) => p.name === 'Amit')).toHaveLength(2)
  expect(problems).toContainEqual({ row: 6, reason: 'duplicateName' })
})

test('only ticked columns end up in the player fields', () => {
  const { players } = mapRows(readSheet(file('xlsx')).rows, mapping)
  expect(players[0]).toEqual({ seq: 0, name: 'रवि पटेल', basePrice: 3000, photoUrl: 'https://drive.google.com/file/d/abc/view', fields: { Role: 'Batsman' } })
})

test('a sheet with a title row above the headers still finds the headers', () => {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[], ['Name', 'Role'], ['Ravi', 'Batsman']]), 'S')
  const { headers, rows } = readSheet(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }))
  expect(headers).toEqual(['Name', 'Role'])
  expect(rows).toEqual([{ Name: 'Ravi', Role: 'Batsman' }])
})

test('a CSV saved by Excel with a BOM keeps a clean first header', () => {
  const data = new TextEncoder().encode('﻿Name,Role\nरवि,Batsman\n').buffer as ArrayBuffer
  expect(readSheet(data).headers).toEqual(['Name', 'Role'])
})

test('columns with no heading and no data are left out', () => {
  const data = new TextEncoder().encode('Name,,\nRavi,,x\n').buffer as ArrayBuffer
  expect(readSheet(data).headers).toEqual(['Name', 'Column 3'])
})

test('importing again keeps the same player (id and photo) when the name matches', () => {
  const photo = new Blob(['x'])
  const old: Player[] = [
    { id: 'a', tournamentId: 't', seq: 0, name: 'Ravi', fields: {}, photoUrl: 'u1', photo },
    { id: 'b', tournamentId: 't', seq: 1, name: 'Amit', fields: {}, photoUrl: 'u2', photo },
  ]
  const again = keepKnown([
    { seq: 0, name: 'ravi', fields: {}, photoUrl: 'u1' },
    { seq: 1, name: 'Amit', fields: {}, photoUrl: 'new' },
    { seq: 2, name: 'Amit', fields: {} },
  ], old, 't')
  expect(again.map((p) => p.id).slice(0, 2)).toEqual(['a', 'b'])
  expect(again[2].id).not.toBe('b') // a second Amit is a new player
  expect(again.map((p) => !!p.photo)).toEqual([true, false, false])
})
