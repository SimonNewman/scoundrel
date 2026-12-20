const test = require('node:test')
const assert = require('node:assert/strict')
const { start, winningRoute, rooms, cards, canAvoid, avoid, canStrike, take } = require('./game')
const deal = (...ids) => start(ids.map(i => cards[i]))

test('44 distinct cards with the original values', () => {
  assert.equal(new Set(cards.map(c=>c.name)).size,44)
  for (const type of ['weapon','monster','potion']) {
    const values = cards.filter(c => c.type === type).map(c => c.value)
    assert.deepEqual(values, type === 'monster'
      ? Array.from({length:26},(_,i) => Math.floor(i/2)+2)
      : [2,3,4,5,6,7,8,9,10])
  }
  const g = start()
  assert.deepEqual(new Set([...g.deck,...g.room]),new Set(cards))
})

test('avoid cycles four cards, preserves progress, and requires a completed turn before reuse', () => {
  const g = start(cards)
  avoid(g)
  assert.equal(g.turn,1)
  assert.deepEqual(g.deck.slice(-4),cards.slice(0,4))
  avoid(g)
  assert.deepEqual(g.room,cards.slice(4,8))
  take(g,cards[6])
  assert.equal(canAvoid(g),false)
  take(g,cards[5])
  take(g,cards[7])
  assert.equal(g.turn,2)
  assert.deepEqual(g.room,[cards[4],...cards.slice(8,11)])
  assert.equal(canAvoid(g),true)
  take(g,cards[4])
  assert.equal(canAvoid(g),false)
})

test('weapon damage, equal strength, bare hands, blocked attacks and forced replacement', () => {
  const g = deal(29,18,19,21,0,26,24)
  take(g,cards[29])
  take(g,cards[18],true)
  assert.equal(g.health,14)
  assert.ok(canStrike(g,cards[19]))
  take(g,cards[19],true)
  assert.equal(g.health,8)
  take(g,cards[21],true)
  assert.equal(g.taken,0)
  take(g,cards[0])
  assert.equal(g.health,6)
  assert.equal(g.slain.length,2)
  take(g,cards[26])
  assert.equal(g.weapon.value,2)
  assert.ok(canStrike(g,cards[24]))
  assert.deepEqual(g.discard,[0,29,18,19].map(i=>cards[i]))
})

test('only the first potion heals even when already full, the next room resets it', () => {
  const g = deal(35,4,39,40,5,8,9)
  take(g,cards[35])
  take(g,cards[4])
  take(g,cards[39])
  assert.equal(g.health,16)
  take(g,cards[40])
  assert.equal(g.health,20)
})

test('death counts overkill and remaining enemies, including those still face up', () => {
  const g = deal(25,22,0,35,1,26)
  take(g,cards[25])
  take(g,cards[22])
  assert.equal(g.score,-11)
  take(g,cards[35])
  assert.equal(g.health,-7)
})

function replayWin(g) {
  const deck = [...g.room, ...g.deck]
  const moves = winningRoute(deck)
  assert.equal(moves.length, deck.length)
  for (const move of moves) {
    if (move.avoid) {
      assert.ok(canAvoid(g))
      avoid(g)
    }
    assert.ok(g.room.includes(move.card))
    if (move.armed) assert.ok(canStrike(g, move.card))
    take(g, move.card, move.armed)
    assert.ok(g.health > 0)
  }
  assert.equal(g.room.length + g.deck.length, 0)
  assert.ok(g.score > 0)
  return moves
}

test('reject lethal rooms and find a win that requires avoiding the opening room', () => {
  assert.equal(winningRoute(cards.slice(18,26)), null)
  const moves = replayWin(deal(25,24,23,22,34,43,42,41))
  assert.ok(moves[0].avoid)
})

test('new games give varied full decks with legal winning routes', t => {
  let seed = 123
  t.mock.method(Math, 'random', () => {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 2 ** 32
  })
  const deals = new Set()
  for (let i = 0; i < 20; i++) {
    const g = start()
    const deck = [...g.room, ...g.deck]
    assert.equal(deck.length, 44)
    assert.deepEqual(new Set(deck), new Set(cards))
    deals.add(deck.map(c => c.art).join(','))
    replayWin(g)
  }
  assert.ok(deals.size > 1)
})

test('repeated losing shuffles fall back to a complete win with the final potion bonus', t => {
  // Leave the deck in its original order, with all monsters first.
  t.mock.method(Math, 'random', () => 0.999)
  const g = start()
  assert.deepEqual(new Set([...g.room, ...g.deck]), new Set(cards))
  for (let i=0;i<42;i++) {
    assert.equal(g.turn,1+Math.floor(i/3))
    const card = g.room[0]
    take(g,card,card.type === 'monster')
  }
  assert.equal(g.turn,rooms)
  assert.equal(g.room.length,2)
  assert.equal(canAvoid(g),false)
  take(g,g.room[0])
  assert.equal(g.score,null)
  take(g,g.room[0])
  assert.equal(g.score,26)
})

test('ordinary victory has no bonus and blocked damage never heals', () => {
  const g=deal(0,34,1)
  take(g,g.room[0])
  take(g,g.room[0])
  take(g,g.room[0],true)
  assert.equal(g.score,18)
})
