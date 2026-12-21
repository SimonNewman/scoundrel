const effects = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const layer = document.getElementById('effects')
  const draw = document.getElementById('draw')
  const gold = '#ffdc73', mint = '#77ffc5', ice = '#91e7ff', red = '#ff787a'

  const route = []
  // Every five rooms show all five backgrounds in a new order, never the same one twice in a row.
  function roomAt(index) {
    while (route.length <= index) {
      const next = Scoundrel.shuffle(['dungeon', 'grove', 'ice', 'forge', 'vault'])
      if (next[0] === route.at(-1)) next.push(next.shift())
      route.push(...next)
    }
    return route[index]
  }
  const scenery = document.getElementById('scenery')
  const ambience = document.querySelector('.ambience')
  const motes = ambience.querySelector('.motes')
  // Reuse the same particles across rooms, with staggered animation phases.
  for (let i = 0; i < 64; i++) {
    const mote = document.createElement('i')
    mote.style.setProperty('--across', (i + Math.random()) / 64)
    mote.style.setProperty('--height', Math.random())
    mote.style.setProperty('--speed', .7 + Math.random() * .6)
    mote.style.setProperty('--sway', (Math.random() - .5) * 8 + 'vw')
    mote.style.animationDelay = -Math.random() * 20 + 's'
    motes.append(mote)
  }

  function stopTravel() {
    for (const animation of scenery.getAnimations({subtree:true})) animation.cancel()
    for (const animation of ambience.getAnimations()) animation.cancel()
  }

  let previewIndex = 0
  function loadRoom(room, priority) {
    const image = document.getElementById(room)
    if (!image.src) {
      image.fetchPriority = priority
      image.src = 'art/rooms/wide/'+room+'.webp'
    }
    return image
  }

  function enterRoom(turn, avoided = 0, ending, health = 20) {
    ambience.classList.toggle('ending',!!ending)
    if (ending) return showRoom(true, ending)
    previewIndex = turn - 1 + avoided
    showRoom(previewIndex !== 0)
    if (!document.body.classList.contains('intro')) {
      loadRoom(turn === Scoundrel.rooms ? 'escape' : roomAt(previewIndex + 1), 'low')
      // The strongest monster can deal 14 damage in one hit.
      if (health <= 14) loadRoom('fallen', 'low')
    }
  }

  function previewNext() {
    previewIndex++
    showRoom(true)
  }

  function showRoom(animate, room = roomAt(previewIndex)) {
    const current = scenery.querySelector('.current')
    const to = loadRoom(room, 'high')
    if (current === to) return
    stopTravel()
    current?.classList.remove('current')
    to.classList.add('current')
    ambience.dataset.room = to.id
    // Keep the last loaded room visible if play outruns the next download.
    if (to.complete && to.naturalWidth) revealRoom(to, animate)
    else to.onload = () => {
      if (to.classList.contains('current')) revealRoom(to, animate)
    }
  }

  function revealRoom(to, animate) {
    const from = scenery.querySelector('.visible')
    if (from === to) return
    from?.classList.remove('visible')
    to.classList.add('visible')
    if (!from || reduced.matches || !animate) return

    // Fade only the outgoing arch so the next room always covers the viewport.
    from.animate([
      {opacity:1,zIndex:1}, {transform:'scale(1.04)',opacity:.75,offset:.5}, {transform:'scale(1.32)',opacity:0,zIndex:1}
    ], {duration:570,easing:'ease-in'})
    // Start at full coverage and advance to the resting scale set in CSS.
    for (const node of [to, ambience]) {
      node.animate([{scale:1,offset:0}], {duration:530,delay:245,fill:'backwards',easing:'ease-out'})
    }
    ambience.animate([{opacity:0},{opacity:0,offset:.64},{opacity:1}],775)
  }

  // Start the scene and its particles at the same scale as the title screen.
  function approach() {
    if (reduced.matches) return
    return Promise.allSettled([scenery.querySelector('.current'), ambience].map(node =>
      node.animate([{scale:'var(--intro-zoom)',offset:0}], {duration:800,easing:'ease-in-out'}).finished))
  }

  // The button stays in its grid cell while its surface moves.
  function tilt(event) {
    if (reduced.matches) return
    const button = event.currentTarget
    const box = button.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width
    const y = (event.clientY - box.top) / box.height
    // Touch keeps targeting the starting card even beyond its edges.
    button.style.setProperty('--x', Math.max(0, Math.min(1, x)) - .5)
    button.style.setProperty('--y', Math.max(0, Math.min(1, y)) - .5)
  }

  function delta(from, to) {
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect()
    return 'translate('+(b.left-a.left+(b.width-a.width)/2)+'px,'+
      (b.top-a.top+(b.height-a.height)/2)+'px)'
  }

  function travel(button, frames, timing) {
    // Keep moving artwork from triggering a card in the slot underneath.
    button.style.pointerEvents = 'none'
    const flight = button.firstElementChild.animate(frames, timing)
    flight.onfinish = flight.oncancel = () => button.style.removeProperty('pointer-events')
  }

  function deal(button, index, returning) {
    if (reduced.matches) return
    travel(button, [
      {transform: delta(button, draw)+' scale(.58) rotate(-12deg) rotateY(85deg)', opacity: 0},
      {opacity: 1, offset: .2},
      {transform: 'translateY(-2%) rotate(1.5deg)', offset: .8},
      {transform: 'none'}
    ], {duration: 340, delay: (returning ? 160 : 0) + index*55, easing: 'ease-out', fill: 'backwards'})
  }

  function arrange(room, buttons, final) {
    // Measure carried cards before the last room switches to a centred pair.
    const before = buttons.map(b => b && [b.offsetLeft, b.offsetTop])
    room.classList.toggle('final', final)
    buttons.forEach((button, i) => {
      if (!button) return
      button.dataset.slot = i + (final ? 2 : 1)
      const dx = before[i][0] - button.offsetLeft, dy = before[i][1] - button.offsetTop
      if (reduced.matches || (!dx && !dy)) return
      travel(button, [
        {transform: 'translate('+dx+'px,'+dy+'px) scale(.94)'},
        {transform: 'none'}
      ], {duration: 255, easing:'ease-out'})
    })
  }

  function transient(node, frames, duration, delay = 0) {
    const animation = node.animate(frames, {duration, delay, fill:'both'})
    animation.onfinish = animation.oncancel = () => node.remove()
  }

  function effectAt(target, name) {
    const rect = target.getBoundingClientRect()
    const board = layer.getBoundingClientRect()
    const node = document.createElement('span')
    node.className = name
    node.style.left = rect.left - board.left + rect.width / 2 + 'px'
    node.style.top = rect.top - board.top + rect.height / 2 + 'px'
    layer.append(node)
    return node
  }

  function select(target, type) {
    const origin = effectAt(target, 'burst selection '+type)
    const width = target.offsetWidth, height = target.offsetHeight
    for (let i = 0; i < 24; i++) {
      const spark = document.createElement('i')
      origin.append(spark)
      const angle = (i + Math.random()) * Math.PI / 12
      const radius = .55 + Math.random() * .22
      const x = Math.cos(angle) * width * radius
      const y = Math.sin(angle) * height * radius
      spark.animate([
        {transform:`translate(${x*.4}px,${y*.4}px) scale(.3)`},
        {transform:`translate(${x*.8}px,${y*.8}px) scale(1.2)`,offset:.32},
        {transform:`translate(${x}px,${y}px) scale(0)`}
      ],{duration:360 + Math.random()*220,fill:'both'})
    }
    transient(origin,[{opacity:1},{opacity:1,offset:.6},{opacity:0}],580)
  }

  function burst(target, color, label, heal = false, delay = 0) {
    const origin = effectAt(target, 'burst')
    origin.style.color = color
    for (let i = 0; i < 18; i++) {
      const spark = document.createElement('i')
      if (heal && i%3 === 0) spark.className = 'plus'
      origin.append(spark)
      const angle = i * Math.PI / 9
      const speed = 3 + Math.random()*5
      const x = Math.cos(angle)*speed
      const y = Math.sin(angle)*speed - 2
      const frames = []
      for (let j = 0; j <= 6; j++) {
        const t = j/6
        const dx = heal ? x*(.5+t*.25) : x*t
        const dy = heal ? y*.4-8*t : y*t+6*t*t
        frames.push({transform: 'translate('+dx+'cqw,'+dy+'cqw) scale('+(1-t*t)+')'})
      }
      spark.animate(frames,{duration:420+Math.random()*260, delay, fill:'both'})
    }
    if (label) {
      const text = document.createElement('b')
      text.textContent = label
      origin.append(text)
      text.animate([
        {transform:'translate(-50%,0) scale(.6)'},
        {transform:'translate(-50%,-3cqw) scale(1.12)', offset:.23},
        {transform:'translate(-50%,-3.5cqw)', offset:.4},
        {transform:'translate(-50%,-5cqw)'}
      ],{duration:760,delay,fill:'both'})
    }
    transient(origin,[{opacity:1},{opacity:1,offset:.72},{opacity:0}],760,delay)
  }

  function leave(button, destination, delay = 0) {
    const ghost = effectAt(button, 'ghost '+button.classList[1])
    ghost.style.width = button.offsetWidth+'px'
    ghost.style.height = button.offsetHeight+'px'
    // Move the departing surface because cloning a canvas loses its pixels.
    ghost.append(button.firstElementChild)
    const end = destination ? delta(button,destination)+' rotate(-10deg) scale(.18)' : 'rotate(9deg) scale(.72)'
    transient(ghost, [
      {transform:'none'},
      {transform:'scale(1.04)',offset:.22,filter:'brightness(1.5)'},
      {transform:end,opacity:0}
    ],destination ? 335 : 210,delay)
  }

  function resolve(button, type, change, armed, spent) {
    if (reduced.matches) return
    select(button,type)
    const health = document.getElementById('health')
    if (change) {
      health.className = change < 0 ? 'hurt' : 'healed'
      health.onanimationend = health.onanimationcancel = () => health.className = ''
    }
    if (type === 'monster') {
      leave(button)
      const hit = effectAt(button, armed ? 'slash' : 'impact')
      transient(hit, [
        {transform:'scale(.1)'}, {transform:'scale(1.2)',offset:.4},
        {transform:'scale(1.4)', opacity:0}
      ],225)
      burst(button,change ? red : gold, change ? change+' HP' : 'Blocked')
    } else if (type === 'weapon') {
      const slot = document.getElementById('slot')
      leave(button,slot)
      burst(slot,ice,'',false,240)
    } else {
      leave(button,change ? health : document.getElementById('waste'))
      burst(button,change ? mint : '#d9c9fa',change ? '+'+change+' HP' : spent ? 'Discarded' : 'Full HP',change > 0)
    }
  }

  function avoid() {
    if (reduced.matches) return
    document.querySelectorAll('#room .card').forEach((node,i) => leave(node,draw,i*28))
  }

  reduced.onchange = () => {
    stopTravel()
    layer.replaceChildren()
    if (reduced.matches) document.querySelectorAll('#room .surface').forEach(node =>
      node.getAnimations().forEach(animation => animation.cancel()))
  }
  function clear() {
    layer.replaceChildren()
    route.length = 0
  }
  return {enterRoom, previewNext, approach, tilt, deal, arrange, resolve, avoid, clear}
})()
