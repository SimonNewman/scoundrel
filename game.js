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

  function shuffle(items, random = Math.random) {
    items = items.slice()
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[items[i], items[j]] = [items[j], items[i]]
    }
    return items
  }

  // FNV-1a over the ASCII seed, then Mulberry32. Each deal owns its
  // stream, including retries when a shuffle has no verified route.
  function seedRandom(seed) {
    let state = 2166136261
    for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619)
    return () => {
      state = (state + 0x6D2B79F5) | 0
      let n = Math.imul(state ^ state >>> 15, 1 | state)
      n ^= n + Math.imul(n ^ n >>> 7, 61 | n)
      return ((n ^ n >>> 14) >>> 0) / 4294967296
    }
  }

  function normalizeSeed(value) {
    const seed = String(value ?? '').trim()
    return /^[a-zA-Z0-9_-]{0,24}$/.test(seed) ? seed.toUpperCase() : null
  }

  function start(source) {
    // Explicit decks are used by the solver and by rule tests.
    let deck = source
    let seed = null
    if (!Array.isArray(source)) {
      seed = normalizeSeed(source)
      if (seed === null) throw new RangeError('Invalid seed')
      if (!seed) seed = Math.floor(Math.random() * 4294967296).toString(16).padStart(8, '0').toUpperCase()
      deck = winnableDeck(seedRandom(seed))
    }
    return {
      seed,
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

  // With identical cards left, a healthier route with an equally usable
  // weapon and potion allowance can play every move the weaker one can.
  function dominates(a, b) {
    return a.health >= b.health && (!a.drank || b.drank) &&
      (a.weapon?.value ?? 0) >= (b.weapon?.value ?? 0) &&
      (a.slain.at(-1)?.value ?? 14) >= (b.slain.at(-1)?.value ?? 14)
  }

  function expand(route, game, groups, weaponWeight) {
    // At equal depth the room size is fixed. One character per card tracks
    // room + deck order, including the rotation when avoiding a room.
    const skipped = game !== route.game
    const order = skipped ? route.order.slice(4) + route.order.slice(0, 4) : route.order
    for (const card of game.room) {
      for (const armed of canStrike(game, card) ? [true, false] : [false]) {
        const g = copyRun(game)
        take(g, card, armed)
        if (g.health <= 0) continue
        const move = { avoid: skipped, card, armed }
        if (g.score !== null) return [...route.moves, move]

        const key = order.replace(String.fromCharCode(card.art), '')
        const group = groups.get(key) ?? []
        if (group.some(other => dominates(other.game, g))) continue
        const survivors = group.filter(other => !dominates(g, other.game))
        // Track damage cleared minus supplies consumed. Health and the
        // equipped weapon determine how much of that progress we can keep.
        const balance = route.balance + (card.type === 'monster' ? card.value :
          -card.value * (card.type === 'weapon' ? weaponWeight : 1))
        const rank = balance + g.health + (g.weapon?.value ?? 0) * (g.slain.at(-1)?.value ?? 14) / 8
        survivors.push({ game: g, moves: [...route.moves, move], order: key, balance, rank })
        groups.set(key, survivors)
      }
    }
  }

  function search(deck, width, weaponWeight) {
    const order = String.fromCharCode(...deck.map(c => c.art))
    let routes = [{ game: start(deck), moves: [], order, balance: 0 }]
    let trimmed = false
    while (routes.length) {
      const groups = new Map()
      for (const route of routes) {
        const win = expand(route, route.game, groups, weaponWeight)
        if (win) return win
        if (canAvoid(route.game)) {
          const skipped = copyRun(route.game)
          avoid(skipped)
          const win = expand(route, skipped, groups, weaponWeight)
          if (win) return win
        }
      }
      routes = []
      for (const group of groups.values()) routes.push(...group)
      routes.sort((a, b) => b.rank - a.rank)
      if (routes.length > width) {
        trimmed = true
        routes.length = width
      }
    }
    return trimmed ? undefined : null
  }

  // Widen the beam only if pruning could have hidden a win. Vary how
  // strongly we favour saving weapons so retries explore different routes.
  // A search that exhausts every option returns null and needs no retry.
  function winningRoute(deck) {
    const passes = [[4, 0.5], [12, 1.5], [32, 1], [64, 0.75], [96, 1.25]]
    for (const [width, weight] of passes) {
      const result = search(deck, width, weight)
      if (result !== undefined) return result
    }
    return null
  }

  function winnableDeck(random) {
    for (let i = 0; i < 12; i++) {
      const deck = shuffle(cards, random)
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

  return { cards, rooms, shuffle, normalizeSeed, winningRoute, winnableDeck, start, canAvoid, avoid, canStrike, damage, deathScore, take }
})()
if (typeof module !== 'undefined') module.exports = Scoundrel
