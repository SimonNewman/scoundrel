const test = require('node:test')
const assert = require('node:assert/strict')
const { start, winningRoute, winnableDeck, rooms, cards, canAvoid, avoid, canStrike, take } = require('./game')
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

test('find a full win missed by the original eight-route search', () => {
  const g = deal(
    3,38,2,13,11,42,4,33,19,32,15,35,5,28,10,40,36,41,27,7,0,29,
    20,22,43,26,39,31,1,18,14,21,16,9,30,37,17,23,6,25,24,34,12,8
  )
  replayWin(g)
})

test('reject a deal that can survive 43 cards but cannot clear the last one', () => {
  const deck = [
    36,38,6,26,41,8,23,15,20,37,40,19,21,35,9,4,17,13,2,10,5,11,
    24,22,16,42,25,7,28,30,14,3,18,43,27,34,33,0,29,12,39,31,1,32
  ].map(i => cards[i])
  assert.equal(winningRoute(deck), null)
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

test('repeated losing shuffles fall back to a complete win with the final potion bonus', () => {
  // Leave the deck in its original order, with all monsters first.
  const g = start(winnableDeck(() => 0.999))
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

test('a generated seed replays the same 44 cards after the run has changed', () => {
  const g = start()
  const deck = [...g.room, ...g.deck]
  assert.match(g.seed, /^[0-9A-F]{8}$/)
  avoid(g)
  take(g, g.room[0])
  const replay = start(g.seed)
  assert.deepEqual([...replay.room, ...replay.deck], deck)
  assert.equal(replay.turn, 1)
  assert.equal(replay.health, 20)
  replayWin(replay)
})

test('seeded retries are reproducible and independent of ambient randomness', t => {
  t.mock.method(Math, 'random', () => assert.fail('Unexpected ambient randomness'))
  // SEED11 needs a second shuffle before the solver finds a win.
  const g = start('  seed11 ')
  assert.equal(g.seed, 'SEED11')
  assert.deepEqual(g, start('SEED11'))
  assert.deepEqual([...g.room,...g.deck].map(c => c.art), [
    28,3,4,34,23,29,7,13,43,18,24,32,5,14,37,15,2,1,20,36,12,21,
    30,42,33,16,35,26,22,25,38,9,41,11,10,6,27,31,0,40,17,8,19,39
  ])
  replayWin(g)
})

test('accept zero and short codes, reject invalid seeds', () => {
  assert.deepEqual(start(0), start('0'))
  assert.notDeepEqual(start('0').room, start('A_1-B').room)
  assert.throws(() => start('bad seed'), RangeError)
  assert.throws(() => start('X'.repeat(25)), RangeError)
})
