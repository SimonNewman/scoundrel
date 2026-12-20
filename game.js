const Scoundrel = (() => {
  const monsters = [
    'Angry Chicken', 'Sewer Rat', 'Grumpy Slime', 'Rabid Mushroom',
    'Goblin Thief', 'Vampire Bat', 'Skeleton Grunt', 'Possessed Pumpkin',
    'Giant Spider', 'Kobold Bomber', 'Mimic Chest', 'Orc Brute',
    'Werewolf', 'Armoured Skeleton', 'Rock Golem', 'Swamp Troll',
    'Minotaur', 'Giant Scorpion', 'Death Knight', 'Cyclops',
    'Lich Queen', 'Hydra', 'Demon King', 'Ancient Dragon',
    'The Devourer', 'The Bone Emperor'
  ]
  const weapons = [
    'Rusty Shiv', 'Goblin Bonker', 'Meat Cleaver', 'Ratcatcher Crossbow',
    "Knight's Longsword", 'Skullcrusher Axe', 'Thunder Hammer',
    'Dragonfang', 'The World Splitter'
  ]
  const potions = [
    'Goblin Juice', 'Berry Brew', 'Mushroom Tonic', "Adventurer's Draught",
    'Fairy Nectar', 'Trollblood Elixir', 'Phoenix Tears', 'Dragonheart Essence',
    'Elixir of Life'
  ]
  const cards = [
    ...monsters.map((name, i) => ({ name, type: 'monster', value: 2 + (i >> 1), art: i })),
    ...weapons.map((name, i) => ({ name, type: 'weapon', value: i + 2, art: 26 + i })),
    ...potions.map((name, i) => ({ name, type: 'potion', value: i + 2, art: 35 + i }))
  ]
  const rooms = Math.ceil(cards.length / 3)

  function shuffle(items) {
    items = items.slice()
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[items[i], items[j]] = [items[j], items[i]]
    }
    return items
  }

  function start(deck = winnableDeck()) {
    return {
      room: deck.slice(0, 4), deck: deck.slice(4), health: 20, weapon: null, slain: [],
      discard: [], turn: 1, taken: 0, avoided: false, drank: false, score: null
    }
  }

  function canAvoid(g) {
    return g.score === null && !g.avoided && !g.taken && g.room.length === 4
  }

  function avoid(g) {
    if (!canAvoid(g)) return
    g.deck.push(...g.room)
    g.room = g.deck.splice(0, 4)
    g.avoided = true
  }

  function canStrike(g, card) {
    return !!g.weapon && card.type === 'monster' && card.value <= (g.slain.at(-1)?.value ?? 14)
  }

  function damage(g, card, armed) {
    return Math.max(0, card.value - (armed ? g.weapon.value : 0))
  }

  function deathScore(g) {
    return [...g.deck, ...g.room].reduce((score, c) =>
      c.type === 'monster' ? score - c.value : score, g.health)
  }

  function take(g, card, armed = false) {
    const index = g.room.indexOf(card)
    if (g.score !== null || index < 0 || (armed && !canStrike(g, card))) return
    g.room.splice(index, 1)
    g.taken++
    if (card.type === 'weapon') {
      if (g.weapon) g.discard.push(g.weapon, ...g.slain)
      g.weapon = card
      g.slain = []
    } else if (card.type === 'potion') {
      if (!g.drank) g.health = Math.min(20, g.health + card.value)
      g.drank = true
      g.discard.push(card)
    } else {
      g.health -= damage(g, card, armed)
      ;(armed ? g.slain : g.discard).push(card)
    }
    if (g.health <= 0) {
      g.score = deathScore(g)
    } else if (!g.deck.length && !g.room.length) {
      g.score = g.health + (g.health === 20 && card.type === 'potion' ? card.value : 0)
    } else if (g.taken === 3) {
      g.turn++
      g.taken = 0
      g.avoided = g.drank = false
      g.room.push(...g.deck.splice(0, 3))
    }
  }

  function copyRun(g) {
    return { ...g, room: g.room.slice(), deck: g.deck.slice(), slain: g.slain.slice(), discard: [] }
  }

  // Estimate HP after the remaining fights. Value unused supplies and
  // weapons that can still hit strong monsters. Only used to order the search.
  function priority(g) {
    let score = g.health + (g.weapon?.value ?? 0) * (g.slain.at(-1)?.value ?? 14) / 8
    for (const c of [...g.room, ...g.deck]) {
      if (c.type === 'monster') score -= c.value
      else score += c.value * (c.type === 'weapon' ? 1.5 : 1)
    }
    return score
  }

  // One step always consumes a card, optionally avoiding a room first.
  function* successors(game) {
    const choices = [game]
    if (canAvoid(game)) {
      const skipped = copyRun(game)
      avoid(skipped)
      choices.push(skipped)
    }
    for (const choice of choices) {
      for (const card of choice.room) {
        for (const armed of canStrike(choice, card) ? [true, false] : [false]) {
          const g = copyRun(choice)
          take(g, card, armed)
          if (g.health > 0) yield { game: g, move: { avoid: choice !== game, card, armed } }
        }
      }
    }
  }

  // Beam search by cards taken. Missing a win just costs us a reshuffle.
  function winningRoute(deck) {
    let routes = [{ game: start(deck), moves: [] }]
    while (routes.length) {
      const next = new Map()
      for (const { game, moves } of routes) {
        for (const { game: g, move } of successors(game)) {
          if (g.score !== null) return [...moves, move]

          // Same future choices at this depth: keep the healthiest run.
          const key = [g.weapon?.value, g.slain.at(-1)?.value, g.drank, g.avoided,
            ...g.room.map(c => c.art), '/', ...g.deck.map(c => c.art)].join(',')
          if ((next.get(key)?.game.health ?? 0) >= g.health) continue
          next.set(key, { game: g, moves: [...moves, move], rank: priority(g) })
        }
      }
      routes = [...next.values()].sort((a, b) => b.rank - a.rank).slice(0, 8)
    }
    return null
  }

  function winnableDeck() {
    for (let i = 0; i < 12; i++) {
      const deck = shuffle(cards)
      if (winningRoute(deck)) return deck
    }
    // Bound startup even with a broken RNG. Equip the 10, heal between
    // pairs of big monsters, then block every remaining hit in descending order.
    return [
      34,25,24, 43,23,22, 42,21,20, 41,19,18,
      40,17,16, 15,14,13, 12,11,10, 9,8,7, 6,5,4, 3,2,1,
      0,26,27, 28,29,30, 31,32,33, 35,36,37, 38,39
    ].map(i => cards[i])
  }

  return { cards, rooms, shuffle, winningRoute, start, canAvoid, avoid, canStrike, damage, deathScore, take }
})()
if (typeof module !== 'undefined') module.exports = Scoundrel
