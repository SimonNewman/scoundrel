const $ = id => document.getElementById(id)
const dialog = $('prompt')
const developer = $('developer')
// Only descendants of the topmost modal can receive input.
function placeDeveloper() {
  const host = dialog.open ? dialog : document.querySelector('main')
  if (developer.parentElement !== host) host.append(developer)
}
dialog.onclose = placeDeveloper
const paths = {
  expand: 'M1 1h6v2H3v4H1ZM9 1h6v6h-2V3H9ZM1 9h2v4h4v2H1ZM13 9h2v6H9v-2h4Z',
  shrink: 'M5 1h2v6H1V5h4ZM9 1h2v4h4v2H9ZM1 9h6v6H5v-4H1ZM9 9h6v2h-4v4H9Z',
  sound: 'M1 6h3V5h1V4h1V3h1V2h2v12H7v-1H6v-1H5v-1H4v-1H1ZM11 5h1v1h1v4h-1v1h-1V9h1V7h-1ZM13 2h1v1h1v2h1v6h-1v2h-1v1h-1v-2h1V4h-1Z',
  soundOff: 'M1 6h3V5h1V4h1V3h1V2h2v12H7v-1H6v-1H5v-1H4v-1H1ZM11 6h1v1h1v1h1V7h1V6h1v2h-1v1h1v2h-1v-1h-1V9h-1v1h-1v1h-1V9h1V8h-1Z',
  music: 'M5 1h9v11h-1v1h-1v1H9v-1H8v-3h1V9h3V5H7v8H6v1H5v1H2v-1H1v-3h1v-1h3Z',
  musicOff: 'M5 2h4v3H7v8H6v1H2v-1H1v-3h1V9h3ZM11 6h1v1h1v1h1V7h1V6h1v2h-1v1h1v2h-1v-1h-1V9h-1v1h-1v1h-1V9h1V8h-1Z',
  menu: 'M1 2h14v2H1ZM1 7h14v2H1ZM1 12h14v2H1Z',
  stats: 'M1 9h3v6H1ZM6 5h4v10H6ZM12 1h3v14h-3Z',
  crown: 'M0 3h2v2h2v2h1V5h1V3h1V1h2v2h1v2h1v2h1V5h2V3h2v5h-1v3H1V8H0ZM2 12h12v2H2Z',
  help: 'M1 2h5v1h1v1h2V3h1V2h5v1h1v11h-6v1H6v-1H0V3h1ZM2 4v8h4v1h1V6H6V5H5V4ZM14 4h-3v1h-1v1H9v7h1v-1h4Z',
  restart: 'M1 2h2v2h1V3h2V2h6v1h2v2h1v6h-1v2h-2v1H6v-1H4v-2h2v1h5v-1h1v-1h1V6h-1V5h-1V4H7v1H5v1h2v2H1Z',
  monster: 'M4 1h8v1h2v2h1v7h-2v1h-1v3h-2v-2H9v2H7v-2H6v2H4v-3H3v-1H1V4h1V2h2ZM3 6v3h4V7H5V6ZM13 6h-2v1H9v2h4ZM7 10v2h2v-2Z',
  weapon: 'M11 1h4v4h-1v1h-1v1h-1v1h-1v1h-1v1H8v1h1v1h1v2H8v-1H7v-1H6v1H5v1H4v1H1v-3h1v-1h1v-1h1V9H3V8H2V6h2v1h1v1h1V6h1V5h1V4h1V3h1V2h1Z',
  potion: 'M5 1h6v2h-1v3h2v1h1v1h1v5h-1v1h-1v1H4v-1H3v-1H2V8h1V7h1V6h2V3H5ZM7 4v3H5v1H4v1h8V8h-1V7H9V4Z',
  avoid: 'M1 3h2v1h1v1h1v1h1v1h1v2H6v1H5v1H4v1H3v1H1v-2h1v-1h1V9h1V7H3V6H2V5H1ZM8 3h2v1h1v1h1v1h1v1h1v2h-1v1h-1v1h-1v1h-1v1H8v-2h1v-1h1V9h1V7h-1V6H9V5H8Z'
}
function icon(name) {
  return '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill-rule="evenodd" d="'+paths[name]+'"/></svg>'
}
const seedInput = $('seed')
seedInput.value = new URLSearchParams(location.search).get('seed') ?? ''
const initialSeed = Scoundrel.normalizeSeed(seedInput.value) || ''
let game = Scoundrel.start(initialSeed)
effects.enterRoom(1)
let roomsAvoided = 0
let saved = {}
// Storage throws when the browser blocks it. Play on with the defaults.
try { saved = JSON.parse(localStorage.getItem('scoundrel')) ?? {} } catch {}
let artVersion = [1,2,3,4].includes(saved.artVersion) ? saved.artVersion : 4
let cardImages = preloadCardArt()
// CSS would otherwise request these only on the first deal or victory.
for (const file of ['textures/scales', 'textures/metal', 'textures/waves', 'textures/stars', 'rooms/valley']) {
  const image = new Image()
  image.fetchPriority = 'low'
  image.src = 'art/'+file+'.svg'
}
const spriteSize = $('sprite-size')
if (Number.isInteger(saved.spriteSize)) spriteSize.value = saved.spriteSize
function saveSettings() {
  const settings = {muted, musicMuted:music.muted, roomZoom, roomOffset, artVersion,
    spriteSize:spriteSize.valueAsNumber, showDeveloper:!developer.hidden}
  try { localStorage.setItem('scoundrel', JSON.stringify(settings)) } catch {}
}
let muted = saved.muted ?? false

function loadClips(folder, names, volume = .5) {
  return names.map(name => {
    const clip = new Audio('sound/'+folder+'-'+name+'.mp3')
    clip.volume = volume
    return clip
  })
}
const clips = {
  attack: loadClips('attack/dragon-studio', ['sword-slice-393847', 'sword-slice-2-393845', 'violent-sword-slice-393839', 'violent-sword-slice-2-393841']),
  punch: loadClips('punch/universfield-punch', ['03-352040', '04-383965', '06-635893', '140236', 'impact-hit-567196']),
  potion: loadClips('potion/freesound_community', ['health-pickup-6860']),
  // Clips at full volume are much quieter recordings than the rest.
  weapon: loadClips('equip/freesound_community', ['item-equip-6904'], 1),
  avoid: [
    ...loadClips('avoid/freesound_community', ['snow-step-1-81064', 'snow-step-2-102324', 'snow-step-3-81065', 'water-step-90358'], 1),
    ...loadClips('avoid/yarzur_ofc', ['st1-footstep-sfx-323053'])
  ],
  win: [
    ...loadClips('win/freesound_community', ['badge-coin-win-14675'], 1),
    ...loadClips('win/xmer', ['soft-treble-win-fade-out-ending-sound-effect-416829'], 1)
  ],
  deal: loadClips('new/oxidvideos', ['taking-playing-card-3-522513']),
  card: loadClips('card/oxidvideos', ['taking-playing-card-2-522516', 'taking-playing-card-522520']),
  button: loadClips('button/denielcz', ['immersivecontrol-button-click-sound-463065'])
}
let clickHasSound = false
function playClip(type) {
  clickHasSound = true
  if (muted) return
  const clip = clips[type][Math.floor(Math.random() * clips[type].length)]
  clip.currentTime = 0
  clip.play().catch(() => {})
}
// Controls without their own sound get the button click, after their handlers run.
document.addEventListener('click', () => { clickHasSound = false }, true)
document.addEventListener('click', event => {
  if (!clickHasSound && event.target.closest('button, a')) playClip('button')
})

const music = new Audio()
music.volume = .3
music.muted = saved.musicMuted ?? false
let victory = false
function playMusic() {
  if (music.muted) return music.pause()
  if (!music.src || music.ended) {
    const tracks = victory ? ['439_Goodhaven'] : ['435_The_Undercroft', '499_Ravaged_Lands', '521_The_Last_Watcher']
    music.src = 'music/'+tracks[Math.floor(Math.random() * tracks.length)]+'.mp3'
  }
  // Browsers reject playback until the player first interacts with the page.
  music.play().catch(() => {})
}
music.onended = playMusic
document.addEventListener('click', playMusic, {once:true})

function modal(title, message, choices) {
  $('heading').textContent = title
  $('message').innerHTML = message
  $('options').replaceChildren()
  for (const [label, action] of choices) {
    const button = document.createElement('button')
    button.textContent = label
    button.disabled = action === false
    button.onclick = () => {
      dialog.close()
      if (action) action()
    }
    $('options').append(button)
  }
  if (!dialog.open) {
    dialog.showModal()
    placeDeveloper()
  }
}
dialog.oncancel = event => {
  if (game.score !== null) event.preventDefault()
}

const runStats = createRunStats()
const statsDialog = $('statistics')
const menuTools = $('menu-tools')
for (const key of ['stats','help']) $(key).insertAdjacentHTML('afterbegin',icon(key))
$('stats').onclick = showStats
$('close-stats').onclick = () => statsDialog.close()

function showStats() {
  const stats = runStats.read()
  const { runs, wins, recent } = stats
  const rate = runs ? wins / runs * 100 : 0
  $('win-rate').textContent = runs ? Number(rate.toFixed(1))+'%' : '—'
  $('run-count').textContent = runs
  $('win-fill').style.width = rate+'%'
  $('win-fill').parentElement.classList.toggle('unplayed', !runs)
  $('wins').textContent = wins + (wins === 1 ? ' win' : ' wins')
  $('losses').textContent = (runs - wins) + (runs - wins === 1 ? ' loss' : ' losses')
  $('best-score').textContent = stats.bestScore ?? '—'
  $('average-score').textContent = runs ? (stats.totalScore / runs).toFixed(1) : '—'
  $('win-streak').textContent = stats.streak
  $('best-streak').textContent = stats.bestStreak
  $('stats-note').textContent = (runStats.temporary ? 'Storage unavailable. Stats last until you leave this page.' :
    'Saved in this browser.') + ' Finished runs count, including replays.'
  $('no-runs').hidden = !!runs
  $('history').hidden = !runs
  const body = $('history').tBodies[0]
  body.replaceChildren()
  for (const run of recent) {
    const row = body.insertRow()
    row.className = run.won ? 'won' : 'lost'
    row.insertCell().innerHTML = run.won ? icon('crown')+'Won' : icon('monster')+'Lost'
    row.insertCell().textContent = run.seed ?? '—'
    const room = row.insertCell()
    const bar = document.createElement('span')
    bar.style.setProperty('--depth', run.room / Scoundrel.rooms * 100+'%')
    room.append(bar, run.room)
    row.insertCell().textContent = run.score
    const action = row.insertCell()
    if (run.seed && Scoundrel.normalizeSeed(run.seed) === run.seed) {
      const replay = document.createElement('button')
      replay.title = 'Replay seed '+run.seed
      replay.setAttribute('aria-label', replay.title)
      replay.innerHTML = icon('restart')
      replay.onclick = () => replayRun(run.seed)
      action.append(replay)
    }
  }
  statsDialog.showModal()
  statsDialog.querySelector('.stats-body').scrollTop = 0
}

function replayRun(seed) {
  statsDialog.close()
  if (document.body.classList.contains('intro')) {
    seedInput.value = seed
    $('start').click()
  } else if (game.score !== null) {
    dialog.close()
    reset(seed)
  } else {
    // Ask before abandoning a live run.
    restartDialog(seed)
  }
}

function seedUrl(base) {
  const url = new URL(base)
  url.searchParams.set('seed', game.seed)
  return url.href
}

function updateSeedUrl() {
  if (!/^https?:$/.test(location.protocol)) return
  // Browsers can block history changes. The deal must still reach the board.
  try { history.replaceState(history.state, '', seedUrl(location.href)) } catch {}
}

// The seed stays selectable even without clipboard permission.
function showSeed() {
  if (!game.seed) return
  const info = document.createElement('div')
  info.className = 'seed-info'
  const code = document.createElement('span')
  code.textContent = game.seed
  info.append('Seed ', code)
  if (navigator.clipboard?.writeText) {
    const copy = document.createElement('button')
    const link = /^https?:$/.test(location.protocol)
    copy.textContent = link ? 'Copy link' : 'Copy seed'
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(link ? seedUrl(location.origin + location.pathname) : game.seed)
        copy.textContent = 'Copied!'
      } catch {
        getSelection().selectAllChildren(code)
        copy.textContent = 'Copy manually'
      }
    }
    info.append(copy)
  }
  $('message').append(info)
}

function readSeed(input) {
  const seed = Scoundrel.normalizeSeed(input.value)
  input.setCustomValidity(seed !== null ? '' :
    'Use up to 24 letters, numbers, hyphens or underscores.')
  return input.reportValidity() ? seed : null
}

function reset(seed) {
  previewRun = null
  document.body.classList.remove('intro')
  effects.clear()
  game = Scoundrel.start(seed)
  updateSeedUrl()
  roomsAvoided = 0
  $('room').replaceChildren()
  render()
}
function preview(card) {
  if (card.type === 'potion') return game.drank ? 'Potion already used. Discard for 0 HP.' :
    'Restore '+Math.min(20 - game.health, card.value)+' HP'
  if (card.type === 'weapon') return (game.weapon ? 'Replace '+game.weapon.name+' with ' : 'Equip ')+card.name
  const armed = Scoundrel.canStrike(game, card)
  return 'Bare hands: '+card.value+' damage'+(armed ? '  /  Weapon: '+Scoundrel.damage(game,card,true)+' damage' :
    game.weapon ? '  /  Too strong for this weapon' : '')
}

function showResult(resume) {
  const won = game.health > 0
  if (won) playClip('win')
  const actions = [['Play again', reset]]
  if (game.seed && !resume) actions.push(['Replay seed', () => reset(game.seed)])
  if (resume) actions.push(['Back to game', resume])
  modal(won ? 'Dungeon cleared!' : 'You have fallen',
    'Room '+game.turn+' / '+Scoundrel.rooms+'<br>Final score: '+game.score, actions)
  if (!resume && game.seed) {
    showSeed()
    const stats = document.createElement('button')
    stats.textContent = 'Stats'
    stats.onclick = showStats
    dialog.querySelector('.seed-info').append(stats)
  }
}

function play(card, armed) {
  if (game.score !== null) return
  const hp = game.health
  const keyboard = document.activeElement.matches(':focus-visible')
  const node = $('card'+card.art)
  const spent = game.drank
  Scoundrel.take(game, card, armed)
  if (game.score !== null) runStats.record(game)
  effects.resolve(node, card.type, game.health - hp, armed, spent)
  render()
  playClip(card.type === 'monster' ? (armed ? 'attack' : 'punch') : card.type)
  // Bare-handed deaths already play a punch.
  if (armed && game.health <= 0) playClip('punch')
  if (game.score !== null) return showResult()
  if (keyboard) $('room').querySelector('.card').focus()
}

function choose(card) {
  if (card.type !== 'monster') return play(card)
  playClip('card')
  const armed = Scoundrel.canStrike(game, card)
  const choices = []
  if (game.weapon) choices.push(armed ?
    ['Use weapon  /  '+Scoundrel.damage(game,card,true)+' damage', () => play(card, true)] :
    ['Weapon limit: '+game.slain.at(-1).value, false])
  choices.push(['Bare hands  /  '+card.value+' damage', () => play(card)], ['Cancel'])
  modal(card.name, 'Strength '+card.value+'  /  '+game.health+' HP left', choices)
  $('message').prepend(cardArt(card))
}

function preloadCardArt() {
  const folder = artVersion === 4 ? 'art/v4' : artVersion === 1 ? 'art' : 'art/v2'
  return Scoundrel.cards.map(card => {
    const number = String(card.art).padStart(2, '0')
    const name = card.name.toLowerCase().replaceAll("'", '').replaceAll(' ', '-')
    const image = new Image()
    image.alt = ''
    if (game.room.includes(card)) image.fetchPriority = 'high'
    image.src = `${folder}/${card.type}s/${number}-${name}.png`
    // Only the 100px sprites are small enough to decode the whole deck up front.
    if (artVersion === 4) image.decode().catch(() => {})
    return image
  })
}

function openingArtReady() {
  const images = game.room.map(card => cardImages[card.art])
  if (images.every(image => image.complete && image.naturalWidth)) return
  // A stalled image must never prevent the player from entering the dungeon.
  return Promise.race([
    Promise.allSettled(images.map(image => image.decode())),
    new Promise(resolve => setTimeout(resolve, 1500))
  ])
}

function cardArt(card) {
  // The same artwork can appear on the board and in a combat dialog at once.
  const image = cardImages[card.art].cloneNode()
  if (artVersion !== 3) {
    image.dataset.art = card.art
    return image
  }
  const canvas = document.createElement('canvas')
  canvas.dataset.art = card.art
  canvas.setAttribute('aria-hidden','true')
  canvas.append(image)
  // Draw cached artwork immediately when opening combat or equipping a weapon.
  if (image.naturalWidth) drawSprite(canvas, image)
  else image.onload = () => drawSprite(canvas, image)
  return canvas
}

// V3 renders the full-resolution artwork on an adjustable pixel grid.
function drawSprite(canvas, image) {
  const scale = spriteSize.valueAsNumber / Math.max(image.naturalWidth, image.naturalHeight)
  canvas.width = Math.round(image.naturalWidth * scale)
  canvas.height = Math.round(image.naturalHeight * scale)
  const ctx = canvas.getContext('2d')
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingEnabled = false
  ctx.globalAlpha = .5
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
}

function addCard(card, slot) {
  const button = document.createElement('button')
  button.className = 'card '+card.type
  button.id = 'card'+card.art
  button.dataset.slot = slot
  button.style.setProperty('--drift-delay', -1.35 * slot + 's')
  button.style.setProperty('--drift-time', 5.4 + (card.art % 5) * .3 + 's')
  const maxValue = card.type === 'monster' ? 14 : 10
  let touch, previewOnly
  button.onpointerenter = event => {
    button.classList.add('tilting')
    effects.tilt(event)
  }
  button.onpointerleave = () => button.classList.remove('tilting')
  button.onpointerdown = event => {
    touch = event.pointerType === 'touch' ? event : null
    previewOnly = false
  }
  button.onpointermove = event => {
    if (touch && Math.hypot(event.clientX-touch.clientX, event.clientY-touch.clientY) > 8) previewOnly = true
    effects.tilt(event)
  }
  button.onpointerup = button.onpointercancel = event => {
    if (touch && (event.type === 'pointercancel' || event.timeStamp-touch.timeStamp >= 400)) previewOnly = true
    touch = null
  }
  button.innerHTML = '<span class="surface"><span class="drift"><span class="glow"></span><span class="face"></span><span class="value">'+card.value+
    '</span><span class="foil"></span><span class="type-icon">'+icon(card.type)+'</span><span class="art"></span><span class="name '+(card.name.length > 15 ? 'long' : '')+'">'+card.name+
    '</span><span class="kind">'+card.type+'</span></span></span>'
  button.querySelector('.art').append(cardArt(card))
  button.firstElementChild.style.setProperty('--shine', (card.value - 2) / (maxValue - 2))
  button.onmouseenter = button.onfocus = () => $('hint').textContent = preview(card)
  button.onmouseleave = button.onblur = () => $('hint').textContent = ''
  button.onclick = event => {
    // A browser can still send a click after a hold or drag. Keyboard clicks have zero detail.
    if (previewOnly && event.detail) return event.stopPropagation()
    choose(card)
  }
  $('room').append(button)
  effects.deal(button,slot-1,game.avoided)
  return button
}

// Reuse the letters so changing a count doesn't restart the motion.
function bobText(text, label) {
  for (let i = 0; i < label.length; i++) {
    let letter = text.children[i]
    if (!letter) {
      letter = document.createElement('span')
      letter.className = 'letter'
      letter.style.animationDelay = -Math.random() * 3 + 's'
      letter.style.animationDuration = 2 + Math.random() + 's'
      text.append(letter)
    }
    if (letter.textContent !== label[i]) letter.textContent = label[i]
  }
  while (text.children.length > label.length) text.lastElementChild.remove()
}

for (const text of document.querySelectorAll('[data-bob]')) {
  const label = text.textContent
  text.replaceChildren()
  bobText(text, label)
}

function showPile(count, stack, size) {
  bobText(count, String(size))
  stack.classList.toggle('empty', !size)
  stack.parentElement.setAttribute('aria-label', count.parentElement.textContent)
}

function render() {
  const g = game
  const ending = g.score === null ? null : g.health > 0 ? 'escape' : 'fallen'
  const won = ending === 'escape'
  effects.enterRoom(g.turn, roomsAvoided, ending, g.health)
  if (won !== victory) {
    victory = won
    music.removeAttribute('src')
    playMusic()
  }
  if (document.body.matches('.intro,.entering')) return
  const health = Math.max(0,g.health)
  bobText($('hp'), String(health))
  document.documentElement.style.setProperty('--health', health/20)
  $('life').style.width = health*5+'%'
  const cleared = won ? Scoundrel.rooms : g.turn - 1
  const track = $('track')
  if (track.getAttribute('aria-valuenow') !== String(cleared)) {
    $('turn').textContent = g.turn
    track.setAttribute('aria-valuenow', cleared)
    track.innerHTML = Array.from({length:Scoundrel.rooms}, (_, i) =>
      '<i class="'+(i < cleared ? 'done' : i === cleared ? 'current' : '')+'"></i>').join('')
  }
  showPile($('deck'), $('draw'), g.deck.length)
  showPile($('discard'), $('waste'), g.discard.length)
  $('hint').textContent = ''
  const target = g.turn === Scoundrel.rooms ? 2 : 3
  const left = target - g.taken
  document.querySelectorAll('#choice i').forEach((dot,i) => {
    dot.hidden = i >= target
    dot.classList.toggle('done', i < g.taken)
  })
  const choice = 'Choose '+left+(left === 1 ? ' card' : ' cards')
  bobText($('choice-text'), choice)
  $('avoid').disabled = !Scoundrel.canAvoid(g)
  $('avoid').title = g.taken ? 'Already exploring this room' : g.avoided ? 'Cannot avoid two rooms in a row' :
    g.room.length < 4 ? 'Final room' : 'Move these cards to the bottom of the dungeon'
  const weapon = g.weapon?.name ?? 'Bare hands'
  if ($('weapon').textContent !== weapon) {
    $('weapon').textContent = weapon
    $('slot').innerHTML = g.weapon ? '<span>'+g.weapon.value+'</span>' : icon('weapon')
    if (g.weapon) $('slot').prepend(cardArt(g.weapon))
  }
  $('kills').innerHTML = g.slain.length ? g.slain.map(c => '<span title="'+c.name+'">'+c.value+'</span>').join(' / ')+
    '<br><b>Limit: '+g.slain.at(-1).value+' or less</b>' : (g.weapon ? 'Any strength' : 'None yet')
  for (const node of [...$('room').children]) {
    if (!g.room.some(c => node.id === 'card'+c.art)) node.remove()
  }
  const buttons = g.room.map(card => $('card'+card.art))
  if (buttons.includes(null)) playClip('deal')
  const final = g.turn === Scoundrel.rooms
  if (!g.taken) effects.arrange($('room'), buttons, final)
  g.room.forEach((card,i) => {
    const button = buttons[i] || addCard(card, i + (final ? 2 : 1))
    button.setAttribute('aria-label',card.name+', '+card.type+' '+card.value+'. '+preview(card))
  })
  $('status').textContent = 'Room '+g.turn+'. '+health+' of 20 health. '+choice+'.'
}
let roomZoom = saved.roomZoom ?? 121
let roomOffset = saved.roomOffset ?? 3
developer.hidden = !saved.showDeveloper
function showArtVersion() {
  $('art-version').textContent = 'Card art V'+artVersion
  $('sprite-controls').hidden = artVersion !== 3
}
showArtVersion()
$('art-version').onclick = () => {
  artVersion = artVersion % 4 + 1
  cardImages = preloadCardArt()
  showArtVersion()
  for (const image of document.querySelectorAll('[data-art]')) {
    image.replaceWith(cardArt(Scoundrel.cards[image.dataset.art]))
  }
  saveSettings()
}
function adjustSpriteSize(step) {
  spriteSize.value = spriteSize.valueAsNumber + step
  $('sprite-pixels').value = spriteSize.value+'px'
  $('sprite-smaller').disabled = spriteSize.value === spriteSize.min
  $('sprite-larger').disabled = spriteSize.value === spriteSize.max
  for (const canvas of document.querySelectorAll('canvas[data-art]')) {
    const image = canvas.firstElementChild
    if (image.naturalWidth) drawSprite(canvas, image)
  }
  if (step) saveSettings()
}
spriteSize.oninput = () => adjustSpriteSize(0)
spriteSize.onchange = saveSettings
$('sprite-smaller').onclick = () => adjustSpriteSize(-1)
$('sprite-larger').onclick = () => adjustSpriteSize(1)
adjustSpriteSize(0)
function adjustRoom(step, shift = 0) {
  roomZoom = Math.max(100, roomZoom + step)
  const limit = (roomZoom - 100) / 2
  roomOffset = Math.max(-limit, Math.min(limit, roomOffset + shift))
  // Anchor the zoom so the background covers the screen even during travel.
  const origin = limit ? 50 - 50 * roomOffset / limit : 50
  document.documentElement.style.setProperty('--room-zoom', roomZoom / 100)
  document.documentElement.style.setProperty('--room-origin', origin + '%')
  $('zoom').value = roomZoom + '%'
  $('room-offset').value = (roomOffset > 0 ? '+' : '') + roomOffset + '%'
  $('zoom-out').disabled = roomZoom === 100
  $('room-up').disabled = roomOffset === -limit
  $('room-down').disabled = roomOffset === limit
  if (step || shift) saveSettings()
}
$('zoom-out').onclick = () => adjustRoom(-1)
$('zoom-in').onclick = () => adjustRoom(1)
$('room-up').onclick = () => adjustRoom(0,-.5)
$('room-down').onclick = () => adjustRoom(0,.5)
adjustRoom(0)
$('next-room').onclick = effects.previewNext
$('win').onclick = () => previewResult(true)
$('death').onclick = () => previewResult(false)
let previewRun
function previewResult(won) {
  previewRun ??= game
  const run = previewRun
  if (won) {
    const health = Math.max(1,run.health)
    game = {...run, health, turn:Scoundrel.rooms, taken:2, score:health}
  } else {
    game = {...run, health:0}
    game.score = Scoundrel.deathScore(game)
  }
  render()
  showResult(() => {
    game = run
    previewRun = null
    render()
    if (game.score !== null) showResult()
  })
}
document.addEventListener('keydown', event => {
  // Holding Enter must not activate the next button when focus moves.
  if (event.key === 'Enter' && event.repeat && event.target.matches('.card, #avoid, #options button')) {
    return event.preventDefault()
  }
  if (statsDialog.open || $('info').open || event.target.matches('input[type=text]')) return
  if (event.key.toLowerCase() !== 'd' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
  developer.hidden = !developer.hidden
  saveSettings()
  // Leave any previewed room.
  if (developer.hidden) render()
})
$('avoid').innerHTML = icon('avoid')+' Avoid room'
$('avoid').onclick = () => {
  effects.avoid()
  Scoundrel.avoid(game)
  roomsAvoided++
  $('room').replaceChildren()
  playClip('avoid')
  render()
  if (document.activeElement === document.body) $('room').querySelector('.card').focus()
}
$('restart').innerHTML = icon('menu')
const fullscreenButtons = document.querySelectorAll('.fullscreen')
function updateFullscreen() {
  const active = document.fullscreenElement
  for (const button of fullscreenButtons) {
    button.innerHTML = icon(active ? 'shrink' : 'expand')
    button.title = active ? 'Exit fullscreen' : 'Enter fullscreen'
    button.setAttribute('aria-label',button.title)
    if (button.id === 'menu-fullscreen') button.append(active ? 'Exit fullscreen' : 'Fullscreen')
  }
}
document.addEventListener('fullscreenchange',updateFullscreen)
updateFullscreen()
for (const button of fullscreenButtons) button.onclick = toggleFullscreen
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen({navigationUI:'hide'})
    else showFullscreenHelp()
  } catch {
    showFullscreenHelp()
  }
}
// Open above the menu so returning leaves the pending seed and run intact.
function showInfo(title, message) {
  $('info-title').textContent = title
  $('info-message').innerHTML = message
  $('info').showModal()
  $('info-message').scrollTop = 0
}
function showFullscreenHelp() {
  const message = matchMedia('(pointer:coarse)').matches
    ? 'Choose <b>Add to Home Screen</b> in your browser menu, then launch the game from its icon.<br><br>On iPhone, use <b>Share</b> in Safari and turn on <b>Open as Web App</b> when adding it.'
    : 'This page cannot switch to fullscreen. Try the fullscreen option in your browser menu.'
  showInfo('Fullscreen',message)
}
function showMuted(key, off, label) {
  $(key).innerHTML = icon(off ? key+'Off' : key)
  $(key).title = (off ? 'Enable ' : 'Mute ')+label
  $(key).setAttribute('aria-label',$(key).title)
}
showMuted('sound', muted, 'sound effects')
showMuted('music', music.muted, 'music')
$('sound').onclick = () => {
  muted = !muted
  showMuted('sound', muted, 'sound effects')
  saveSettings()
}
$('music').onclick = () => {
  music.muted = !music.muted
  playMusic()
  showMuted('music', music.muted, 'music')
  saveSettings()
}
$('restart').onclick = () => restartDialog('')
function restartDialog(seed) {
  const actions = [['Keep playing']]
  if (game.seed) actions.push(['Replay seed', () => reset(game.seed)])
  actions.push(['New game'])
  modal('New game', 'Starting over will end your current run.', actions)
  $('options').after(menuTools)
  showSeed()
  const field = document.createElement('label')
  field.className = 'seed-field'
  const input = seedInput.cloneNode()
  field.append('New seed', input)
  input.id = 'next-seed'
  input.value = seed
  $('message').append(field)
  const play = $('options').lastElementChild
  input.oninput = () => {
    input.setCustomValidity('')
    play.textContent = input.value.trim() ? 'Play seed' : 'New game'
  }
  input.oninput()
  input.onkeydown = event => { if (event.key === 'Enter') play.click() }
  play.onclick = () => {
    const seed = readSeed(input)
    if (seed === null) return
    dialog.close()
    reset(seed)
  }
}
$('help').onclick = () => showInfo('How to play',
  `<div class="rules">
    <p><b>Seed.</b> Enter a seed to play the same deck again, or leave it blank for a random deal. Open the new game menu to see and share your seed.</p>
    <p><b>Explore.</b> Choose three of the four cards in any order. The fourth stays for the next room. Clear the last two cards to escape.</p>
    <p><b>Avoid.</b> Before choosing, you may send all four cards to the bottom of the deck. You cannot avoid twice in a row.</p>
    <p><b>Monsters.</b> Lose their strength in HP, or use a weapon to reduce damage by its power, down to zero.</p>
    <p><b>Weapons.</b> Picking one up replaces your weapon and clears its kills. Each kill limits the next target to that strength or lower. Bare hands leave this limit unchanged.</p>
    <p><b>Potions.</b> Only the first per room heals, up to 20 HP. Extra potions are discarded.</p>
    <p><b>Score.</b> Keep your remaining HP. Finish at 20 with a potion to add its value. On death, subtract all remaining monsters from your final HP.</p>
    <a href="Scoundrel.pdf" target="_blank" rel="noopener">Original rules by Zach Gage and Kurt Bieg</a>
  </div>`)
seedInput.oninput = () => seedInput.setCustomValidity('')
seedInput.onkeydown = event => { if (event.key === 'Enter') $('start').click() }
$('start').onclick = async () => {
  const seed = readSeed(seedInput)
  if (seed === null) return
  if (seed !== initialSeed) game = Scoundrel.start(seed)
  updateSeedUrl()
  const keyboard = $('start').matches(':focus-visible')
  document.body.className = 'entering'
  await Promise.all([effects.approach(), openingArtReady()])
  document.body.className = ''
  render()
  if (keyboard) $('room').querySelector('.card').focus()
}
playMusic()
