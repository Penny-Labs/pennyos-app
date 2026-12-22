import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { institutionIcon, institutionIndex, institutionInitials, searchInstitutions } from '../app/utils/institutions.ts'

const assets = new URL('../app/assets/banks/', import.meta.url)
const directory = readFileSync(new URL('us.txt', assets), 'utf8').trim().split('\n')

test('only a known name or full alias gets a bank logo', () => {
  assert.equal(institutionIcon('WELLS FARGO BANK, N.A.'), 'wells-fargo')
  assert.equal(institutionIcon('J.P. Morgan Chase Bank'), 'chase')
  assert.equal(institutionIcon('us bank'), 'u-s-bank')
  assert.equal(institutionIcon('PNC'), 'pnc')
  assert.equal(institutionIcon('Truist Bank'), 'truist')
  assert.equal(institutionIcon('Citizens Bank'), undefined)
  assert.equal(institutionIcon('Fidelity Bank'), undefined)
  assert.equal(institutionIcon('Chase County Credit Union'), undefined)
  assert.equal(institutionIcon('Wells'), undefined)
  assert.equal(institutionInitials('  North-Pier Savings'), 'NP')
  assert.equal(institutionInitials('Crédit Mutuel'), 'CM')
})

test('directory search ranks matches, groups aliases and respects saved spelling in the current view', () => {
  const saved = ['Chase Bank', 'Chase Bank', 'Torchflower Cooperative', 'Wellspring Savings']
  const index = institutionIndex(saved, directory)
  const matches = query => searchInstitutions(index, query)
  assert.deepEqual(matches('').slice(0, 3), ['Chase Bank', 'Torchflower Cooperative', 'Wellspring Savings'])
  assert.equal(matches('jp morgan')[0], 'Chase Bank')
  assert.equal(matches('BofA')[0], 'Bank of America')
  assert.equal(matches('wells fargo')[0], 'Wells Fargo')
  assert.equal(matches('Sea Isle City')[0], '1st Bank of Sea Isle City')
  assert.equal(matches('Chase').includes('Chase'), false)
  assert.equal(matches('Bank').length, 10)
  assert.deepEqual(matches('Torchflower'), ['Torchflower Cooperative'])
  assert.deepEqual(searchInstitutions(institutionIndex([], directory), 'Torchflower'), [])
  assert.deepEqual(searchInstitutions(institutionIndex([], []), 'amex'), ['American Express'])
})

test('every bundled logo has one searchable institution and self-contained artwork', () => {
  const files = readdirSync(assets).filter(file => /\.(svg|webp)$/.test(file))
  const icons = institutionIndex([], []).map(entry => institutionIcon(entry.name)).sort()
  assert.deepEqual(icons, files.map(file => file.split('.')[0]).sort())
  for (const file of files) {
    if (file.endsWith('.webp')) {
      const header = readFileSync(new URL(file, assets)).toString('ascii', 8, 12)
      assert.equal(header, 'WEBP')
      continue
    }
    const svg = readFileSync(new URL(file, assets), 'utf8')
    assert.match(svg, /<svg [^>]*viewBox=/)
    assert.doesNotMatch(svg, /<script|<foreignObject|\bhref=|\bon\w+=|url\(\s*['"]?https?:/i)
  }
})
