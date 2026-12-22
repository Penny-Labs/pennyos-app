import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { institutionIcon, institutionIndex, institutionInitials, institutionKeys, searchInstitutions } from '../app/utils/institutions.ts'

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

test('only public directory names have stable website IDs and bank artwork is absent', () => {
  assert.deepEqual(readdirSync(assets), ['us.txt'])
  const ids = institutionIndex([], []).map(entry => institutionIcon(entry.name))
  assert.equal(ids.length, new Set(ids).size)
  for (const id of ids) assert.match(id, /^[a-z0-9-]+$/)
  const keys = institutionKeys(directory)
  assert.equal(institutionIcon('Chase Bank', keys), 'chase')
  assert.equal(institutionIcon('1st Bank of Sea Isle City', keys), 'us-1stbankofseaislecity')
  assert.equal(institutionIcon('Chase County Credit Union', keys), undefined)
  assert.equal(institutionIcon('https://bank.example', keys), undefined)
  assert.equal(institutionIcon('My own lender', keys), undefined)
})
