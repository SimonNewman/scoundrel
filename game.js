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

  function start(deck = shuffle(cards)) {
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
  return { cards, rooms, shuffle, start, canAvoid, avoid, canStrike, damage, deathScore, take }
})()
if (typeof module !== 'undefined') module.exports = Scoundrel
