const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const { tmpdir } = require('node:os')
const { join } = require('node:path')

async function mobile(browser) {
  const page = await browser.newPage({isMobile:true,hasTouch:true,reducedMotion:'reduce',viewport:{width:390,height:844}})
  const snap = name => page.screenshot({path:join(tmpdir(),'scoundrel-mobile-'+name+'.png')})
  await page.goto(pathToFileURL('index.html').href)
  await page.waitForSelector('#rotate[open]')
  await snap('portrait')
  await page.setViewportSize({width:844,height:390})
  await page.waitForSelector('#rotate',{state:'hidden'})
  await snap('intro')
  await page.tap('#start')
  await page.evaluate(async () => {
    const hand = [8,29,38,0].map(i=>Scoundrel.cards[i])
    game = Scoundrel.start([...hand,...Scoundrel.cards.filter(c=>!hand.includes(c))])
    render()
    await Promise.all([...document.images].map(image=>image.decode()))
  })
  for (const [width,height] of [[844,390],[740,280],[1024,768],[667,375],[568,320]]) {
    await page.setViewportSize({width,height})
    await snap(width)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight && document.documentElement.scrollWidth<=innerWidth))
    const cards = await page.locator('.card').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()))
    assert.equal(cards.length,4)
    const avoid = await page.locator('#avoid').boundingBox()
    assert.ok(cards.every(r=>r.top===cards[0].top && r.bottom < avoid.y))
    assert.ok(avoid.height>=44 && avoid.y+avoid.height<=height)
    const title = await page.locator('h1').boundingBox()
    assert.ok(title.x+title.width < (await page.locator('nav').boundingBox()).x)
  }
  const clipped = await page.evaluate(() => {
    const label = document.querySelector('.name')
    const failures = []
    for (const {name} of Scoundrel.cards) {
      label.textContent = name
      label.classList.toggle('long',name.length>15)
      if (label.scrollWidth>label.clientWidth || label.scrollHeight>label.clientHeight) failures.push(name)
    }
    label.textContent = game.room[0].name
    label.classList.remove('long')
    return failures
  })
  assert.deepEqual(clipped,[])
  await page.tap('#card29')
  await page.tap('#card8')
  await snap('battle')
  await page.setViewportSize({width:320,height:568})
  await page.waitForSelector('#rotate[open]')
  await page.setViewportSize({width:568,height:320})
  await page.waitForSelector('#rotate',{state:'hidden'})
  assert.equal(await page.textContent('#heading'),'Giant Spider')
  await page.tap('#options button:first-child')
  assert.equal(await page.textContent('#hp'),'19')
  await page.tap('#card38')
  assert.equal(await page.textContent('#turn'),'2')
  await page.tap('#help')
  await snap('rules')
  await page.tap('#options button')
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.tap('#avoid')
  assert.equal(await page.isDisabled('#avoid'),true)
  await page.waitForFunction(()=>[...document.querySelectorAll('.card')].every(c=>!c.style.pointerEvents))
  await snap('next')
  await page.close()
}

async function test() {
  const browser = await chromium.launch({executablePath: process.env.CHROME})
  try {
    await mobile(browser)
    const page = await browser.newPage({reducedMotion:'reduce'})
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', msg => { if (['warning','error'].includes(msg.type())) errors.push(msg.text()) })
    // Keep shuffles in their listed order so each room is predictable.
    await page.addInitScript(() => {
      window.realRandom = Math.random
      Math.random = () => .999
    })
    await page.goto(pathToFileURL('index.html').href)
    const introScale = () => page.locator('#scenery .current').evaluate(el => Number(getComputedStyle(el).scale))
    const vignette = () => page.locator('#vignette').evaluate(el => getComputedStyle(el).opacity)
    assert.equal(await vignette(),'1')
    const titleBox = () => page.locator('h1').boundingBox()
    const introTitle = await titleBox()
    const viewport = page.viewportSize()
    assert.ok(Math.abs(introTitle.x + introTitle.width/2 - viewport.width/2) < 1)
    assert.ok(Math.abs(introTitle.y + introTitle.height/2 - viewport.height/2) < 5)
    assert.equal(await introScale(),1)
    assert.equal(await page.isVisible('#health'),false)
    assert.equal(await page.isVisible('#avoid'),false)
    assert.equal(await page.locator('.card').count(),0)
    await page.screenshot({path:join(tmpdir(),'scoundrel-intro.png')})
    await page.click('#start')
    assert.equal(await page.isVisible('#start'),false)
    assert.equal(await page.isVisible('#health'),true)
    assert.equal(await page.isVisible('#developer'),false)
    await page.keyboard.press('Control+d')
    assert.equal(await page.isVisible('#developer'),false)
    await page.keyboard.press('d')
    assert.equal(await page.isVisible('#developer'),true)
    assert.equal(await introScale(),1.21)
    assert.equal(await vignette(),'0')
    const gameTitle = await titleBox()
    assert.ok(gameTitle.width < introTitle.width && gameTitle.y < introTitle.y)
    assert.ok(Math.abs(gameTitle.x + gameTitle.width/2 - viewport.width/2) < 1)
    assert.equal(await page.textContent('#zoom'),'121%')
    assert.equal(await page.textContent('#room-offset'),'+3%')
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map(image => image.decode()))
      await Promise.all(Scoundrel.cards.map(c => {
        const image = new Image()
        image.src = cardImage(c)
        return image.decode()
      }))
      const deck = [8,29,38,0,4,5,6].map(i => Scoundrel.cards[i])
      game = Scoundrel.start([...deck,...Scoundrel.cards.filter(c=>!deck.includes(c))])
      render()
    })
    assert.deepEqual(errors,[])
    const backgrounds = await page.evaluate(() => {
      const scenes = []
      for (let i=1;i<=Scoundrel.rooms;i++) {
        effects.enterRoom(i)
        scenes.push(document.querySelector('#scenery .current').id)
      }
      effects.enterRoom(1)
      return scenes
    })
    assert.equal(new Set(backgrounds).size,5)
    assert.ok(backgrounds.every((name,i) => name !== backgrounds[i-1]))
    const longRun = await page.evaluate(() => {
      const scenes = []
      for (let turn=1;turn<=Scoundrel.rooms;turn++) {
        for (const skips of turn === Scoundrel.rooms ? [turn-1] : [turn-1,turn]) {
          effects.enterRoom(turn,skips)
          scenes.push(document.querySelector('#scenery .current').id)
        }
      }
      effects.enterRoom(1)
      return scenes
    })
    assert.ok(longRun.every((name,i) => name !== longRun[i-1]))
    const starts = await page.evaluate(() => {
      const fixed = Math.random
      Math.random = realRandom
      const starts = Array.from({length:60}, () => {
        effects.clear()
        const scenes = Array.from({length:20}, (_, i) => {
          effects.enterRoom(i+1)
          return document.querySelector('#scenery .current').id
        })
        if (scenes.some((name,i) => name === scenes[i-1]) || new Set(scenes.slice(0,5)).size !== 5) throw new Error(scenes.join())
        return scenes[0]
      })
      Math.random = fixed
      effects.clear()
      effects.enterRoom(1)
      return starts
    })
    assert.equal(new Set(starts).size,5)
    const scene = () => page.getAttribute('#scenery .current','id')
    const travelCount = () => page.locator('#scenery').evaluate(el=>el.getAnimations({subtree:true}).length)
    const ambientCount = () => page.locator('.ambience').evaluate(el=>el.getAnimations({subtree:true}).length)
    const heartCount = () => page.locator('#health svg').evaluate(el => el.getAnimations().length)
    assert.equal(await ambientCount(),0)
    assert.equal(await heartCount(),0)
    const setHealth = health => page.evaluate(health => {
      game.health = health
      render()
      return Number(getComputedStyle(document.getElementById('danger')).opacity)
    },health)
    assert.equal(await setHealth(8),0)
    assert.ok(await setHealth(7) > .1)
    assert.ok(await setHealth(1) > .9)
    assert.equal(await setHealth(20),0)
    assert.equal(await scene(),'dungeon')
    for (const width of [1280,1920]) {
      await page.setViewportSize({width,height:width*9/16})
      await page.screenshot({path:join(tmpdir(),'scoundrel-'+width+'.png')})
      assert.equal(await page.locator('.card').count(),4)
      const rects = await page.locator(".card").evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()))
      assert.ok(rects.every(r => r.y === rects[0].y && r.height > 1.3*r.width))
      const [draw, discard] = await page.locator('.stack').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()))
      assert.ok(draw.right < rects[0].left && discard.left > rects.at(-1).right)
      assert.ok(draw.top > rects[0].bottom && draw.top === discard.top)
      const panel = await page.locator('#developer').boundingBox()
      assert.ok(panel.y + panel.height < discard.top)
      assert.equal(await page.evaluate(()=>document.fonts.check('20px Dungeon')),true)
      assert.equal(await page.evaluate(()=>document.body.scrollHeight<=innerHeight),true)
    }
    const track = () => page.evaluate(() => decodeURI(music.src).split('/').at(-1))
    const dungeonTrack = /^(435_The_Undercroft|499_Ravaged_Lands|521_The_Last_Watcher)\.mp3$/
    assert.match(await track(),dungeonTrack)
    const mutes = () => page.evaluate(() => [muted, music.muted])
    await page.click('#sound')
    assert.deepEqual(await mutes(),[true,false])
    await page.click('#music')
    assert.deepEqual(await mutes(),[true,true])
    assert.equal(await page.getAttribute('#music','aria-label'),'Enable music')
    await page.screenshot({path:join(tmpdir(),'scoundrel-muted.png')})
    await page.click('#sound')
    assert.deepEqual(await mutes(),[false,true])
    await page.click('#music')
    assert.deepEqual(await mutes(),[false,false])
    await page.waitForFunction(() => !music.paused && music.currentTime > 0)
    await setHealth(1)
    const beforeWin = await page.evaluate(()=>JSON.stringify(game))
    await page.click('#win')
    assert.equal(await page.isVisible('#danger'),false)
    await page.keyboard.press('d')
    await page.keyboard.press('d')
    assert.equal(await page.textContent('#heading'),'Dungeon cleared!')
    assert.equal(await scene(),'escape')
    assert.equal(await page.isVisible('main'),false)
    assert.equal(await ambientCount(),0)
    const valley = () => page.locator('#scenery').evaluate(el => getComputedStyle(el,'::after').backgroundImage)
    assert.doesNotMatch(await valley(),/valley\.svg/)
    assert.equal(await track(),'439_Goodhaven.mp3')
    await page.evaluate(() => music.onended())
    assert.equal(await track(),'439_Goodhaven.mp3')
    await page.screenshot({path:join(tmpdir(),'scoundrel-escape-preview.png')})
    assert.equal(await page.locator('#track .done').count(),15)
    await page.getByRole('button',{name:'Back to game'}).click()
    assert.equal(await page.isVisible('main'),true)
    assert.match(await track(),dungeonTrack)
    assert.equal(await page.evaluate(()=>JSON.stringify(game)),beforeWin)
    await setHealth(20)
    assert.equal(await scene(),'dungeon')
    const driftingCards = () => page.locator('.card .drift').evaluateAll(nodes =>
      nodes.filter(node => node.getAnimations().some(a => a.animationName === 'drift')).length)
    assert.equal(await driftingCards(),0)
    const heard = () => page.evaluate(() => Object.keys(clips).flatMap(type =>
      clips[type].filter(clip => !clip.paused).map(() => type)))
    const silence = () => page.waitForFunction(() => Object.values(clips).flat().every(clip => clip.paused))
    assert.deepEqual(await page.evaluate(() => Promise.all(Object.values(clips).flat().map(clip =>
      clip.readyState || new Promise(done => {
        clip.onloadedmetadata = () => done(1)
        clip.onerror = () => done(clip.src)
      })))).then(states => states.filter(state => typeof state === 'string')),[])
    await silence()
    await page.focus('#card29')
    await page.keyboard.press('Enter')
    assert.deepEqual(await heard(),['weapon'])
    assert.equal(await page.isDisabled('#avoid'),true)
    assert.equal(await page.locator('#effects > *').count(),0)
    await page.hover('#card8')
    assert.match(await page.textContent('#hint'),/Weapon: 1 damage/)
    await silence()
    await page.click('#card8')
    await silence()
    await page.click('#options button:first-child')
    assert.deepEqual(await heard(),['attack'])
    assert.equal(await page.textContent('#hp'),'19')
    await silence()
    await page.click('#card38')
    assert.deepEqual(await heard(),['potion','deal'])
    assert.equal(await page.textContent('#hp'),'20')
    assert.equal(await page.textContent('#turn'),'2')
    assert.equal(await scene(),'grove')
    assert.equal(await travelCount(),0)
    await silence()
    await page.click('#avoid')
    assert.deepEqual(await heard(),['avoid','deal'])
    assert.equal(await scene(),'ice')
    assert.equal(await travelCount(),0)
    assert.equal(await page.getAttribute('#track','aria-valuenow'),'1')
    assert.equal(await page.textContent('#turn'),'2')
    assert.equal(await page.isDisabled('#avoid'),true)
    await page.click('#help')
    await page.keyboard.press('Escape')
    await page.click('#restart')
    await page.click('#options button:last-child')
    assert.equal(await page.textContent('#turn'),'1')
    assert.equal(await scene(),'dungeon')
    await page.emulateMedia({reducedMotion:'no-preference'})
    assert.equal(await heartCount(),2)
    const pace = name => page.evaluate(name =>
      document.getAnimations().find(a => a.animationName === name).effect.getTiming().duration,name)
    const calm = await pace('heartbeat')
    const glow = await pace('throb')
    await setHealth(1)
    assert.ok(await pace('heartbeat') < calm/2)
    assert.equal(await pace('throb'),glow)
    await setHealth(20)
    for (const [turn, motion] of [[1,'wisp'],[2,'firefly'],[3,'snow'],[4,'ember'],[5,'treasure']]) {
      await page.evaluate(turn => effects.enterRoom(turn),turn)
      assert.equal(await page.getAttribute('.ambience','data-room'),await scene())
      assert.equal(await page.locator('.motes i').first().evaluate(el => getComputedStyle(el).animationName),motion)
    }
    await page.evaluate(() => effects.enterRoom(1))
    await page.setViewportSize({width:1280,height:800})
    await page.evaluate(() => {
      game = Scoundrel.start([0,30,43,25].map(i => Scoundrel.cards[i]))
      render()
    })
    await page.mouse.move(0,0)
    const idle = await page.locator('#card25 .foil').evaluate(async foil => {
      await Promise.all(foil.getAnimations().map(a => a.finished))
      const drift = foil.parentElement.getAnimations().find(a => a.animationName === 'drift')
      const {duration,delay} = drift.effect.getTiming()
      drift.pause()
      const samples = [0,.35].map(phase => {
        drift.currentTime = duration * (1 + phase) + delay
        return getComputedStyle(foil).backgroundPosition
      })
      drift.play()
      return {samples, opacity:Number(getComputedStyle(foil).opacity)}
    })
    assert.notEqual(idle.samples[0],idle.samples[1])
    assert.ok(idle.opacity > 0 && idle.opacity < .35)
    const textures = await page.locator('.card .drift').evaluateAll(nodes => nodes.map(node =>
      getComputedStyle(node, '::before').backgroundImage))
    assert.equal(new Set(textures).size,3)
    const shine = []
    for (const id of [0,30,43,25]) {
      const card = page.locator('#card'+id)
      await card.hover({position:{x:48,y:88}})
      shine.push(await card.locator('.foil').evaluate(async node => {
        await Promise.all(node.getAnimations().map(a => a.finished))
        return Number(getComputedStyle(node).opacity)
      }))
      if (id === 25) await page.screenshot({path:join(tmpdir(),'scoundrel-foil.png')})
      else if (id !== 0) await page.screenshot({path:join(tmpdir(),'scoundrel-'+id+'.png')})
    }
    assert.deepEqual(shine,[0,.5,1,1])
    await page.mouse.move(0,0)
    await page.evaluate(() => {
      game = Scoundrel.start([29,8,38,0,4,5,6].map(i => Scoundrel.cards[i]))
      render()
    })
    await page.waitForFunction(()=>[...document.querySelectorAll('.card')].every(c=>!c.style.pointerEvents))
    assert.equal(await driftingCards(),4)
    const beforePreview = await page.evaluate(()=>JSON.stringify(game))
    assert.equal(await page.textContent('#zoom'),'121%')
    assert.equal(await page.textContent('#room-offset'),'+3%')
    const roomTop = () => page.locator('#scenery .current').evaluate(el=>el.getBoundingClientRect().top)
    const defaultTop = await roomTop()
    await page.click('#room-up')
    assert.equal(await page.textContent('#room-offset'),'+2.5%')
    assert.ok(await roomTop() < defaultTop)
    for (let i=0;i<21;i++) await page.click('#zoom-out')
    assert.equal(await page.textContent('#zoom'),'100%')
    assert.equal(await page.textContent('#room-offset'),'0%')
    assert.ok(await page.isDisabled('#room-up'))
    assert.ok(await page.isDisabled('#room-down'))
    assert.ok(await page.isDisabled('#zoom-out'))
    await page.click('#zoom-in')
    await page.click('#room-down')
    assert.equal(await page.textContent('#room-offset'),'+0.5%')
    assert.ok(await page.isDisabled('#room-down'))
    assert.equal(await roomTop(),0)
    assert.deepEqual(await page.locator('#scenery .current,.ambience').evaluateAll(nodes =>
      nodes.map(node => Number(getComputedStyle(node).scale))),[1.01,1.01])
    await page.click('#next-room')
    assert.equal(await page.textContent('#zoom'),'101%')
    assert.equal(await scene(),'grove')
    assert.ok(await travelCount() > 0)
    const frames = await page.evaluate(() => {
      const ambience = document.querySelector('.ambience')
      const animations = [...document.getElementById('scenery').getAnimations({subtree:true}), ...ambience.getAnimations()]
      animations.forEach(a => a.pause())
      const room = document.querySelector('#scenery .current')
      return [0, 250, 400, 490, 600, 700, 775, 800].map(time => {
        animations.forEach(a => a.currentTime = time)
        const rect = room.getBoundingClientRect()
        const covered = rect.left <= 0 && rect.top <= 0 && rect.right >= innerWidth &&
          rect.bottom >= innerHeight && getComputedStyle(room).opacity === '1'
        return {covered, width:rect.width, effectsWidth:ambience.getBoundingClientRect().width}
      })
    })
    assert.ok(frames.every(frame => frame.covered))
    assert.ok(frames.every(frame => frame.width === frame.effectsWidth))
    assert.ok(frames.every((frame,i) => !i || frame.width >= frames[i-1].width))
    await page.click('#next-room')
    assert.equal(await scene(),'ice')
    assert.equal(await page.evaluate(()=>JSON.stringify(game)),beforePreview)
    await page.keyboard.press('d')
    await page.waitForSelector('#dungeon.current')
    const spider = page.locator('#card8')
    const box = await spider.boundingBox()
    await spider.hover({position:{x:35,y:70}})
    await page.evaluate(() => Promise.all(document.querySelector('#card8 .surface').getAnimations().map(a=>a.finished)))
    assert.deepEqual(await spider.boundingBox(),box)
    const depth = await spider.evaluate(card => ['.name','.art img','.value'].map(selector =>
      new DOMMatrix(getComputedStyle(card.querySelector(selector)).transform).m43))
    assert.deepEqual(depth,[12,24,18])
    const shift = await spider.locator('.art img').evaluate(art => {
      const raised = art.getBoundingClientRect()
      art.style.transform = 'none'
      const flat = art.getBoundingClientRect()
      art.style.removeProperty('transform')
      return Math.hypot(raised.x-flat.x+(raised.width-flat.width)/2,
        raised.y-flat.y+(raised.height-flat.height)/2)
    })
    assert.ok(shift > 3)
    assert.notEqual(await spider.locator('.surface').evaluate(node=>getComputedStyle(node).scale),'1')
    await page.screenshot({path:join(tmpdir(),'scoundrel-hover.png')})
    await page.click('#card29')
    await page.click('#card8')
    await page.click('#options button:first-child')
    await page.waitForSelector('#effects .burst b')
    assert.equal(await page.locator('#effects .burst b').last().textContent(),'-1 HP')
    await page.click('#card38')
    assert.equal(await page.locator('#effects .burst b').last().textContent(),'+1 HP')
    assert.ok(await travelCount() > 0)
    await page.waitForSelector('#effects > *',{state:'detached'})
    await page.waitForFunction(()=>!document.getElementById('scenery').getAnimations({subtree:true}).length)
    assert.equal(await scene(),'grove')
    await page.screenshot({path:join(tmpdir(),'scoundrel-grove.png')})
    await page.click('#avoid')
    assert.equal(await page.locator('#effects .ghost').count(),4)
    assert.equal(await scene(),'ice')
    assert.ok(await travelCount() > 0)
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.waitForSelector('#effects > *',{state:'detached'})
    assert.equal(await ambientCount(),0)
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.evaluate(() => {
      game = Scoundrel.start([Scoundrel.cards[25],Scoundrel.cards[24]])
      game.turn = 15
      render()
    })
    for (const id of [25,24]) {
      await silence()
      await page.click('#card'+id)
      await silence()
      await page.click('#options button:first-child')
      assert.deepEqual(await heard(),['punch'])
    }
    assert.equal(await page.textContent('#heading'),'You have fallen')
    assert.match(await track(),dungeonTrack)
    assert.equal(await scene(),'dungeon')
    await page.click('#options button')
    await page.evaluate(() => {
      game = Scoundrel.start([Scoundrel.cards[26],Scoundrel.cards[25]])
      game.turn = 15
      game.health = 5
      render()
    })
    await page.click('#card26')
    await silence()
    await page.click('#card25')
    await silence()
    await page.click('#options button:first-child')
    assert.equal(await page.textContent('#heading'),'You have fallen')
    assert.deepEqual(await heard(),['attack','punch'])
    await page.click('#options button')
    await page.evaluate(() => {
      game = Scoundrel.start([Scoundrel.cards[0],Scoundrel.cards[43]])
      game.turn = 15
      render()
    })
    await page.click('#card0')
    await page.click('#options button:first-child')
    await silence()
    await page.click('#card43')
    assert.deepEqual(await heard(),['potion','win'])
    assert.equal(await page.textContent('#heading'),'Dungeon cleared!')
    assert.equal(await scene(),'escape')
    await page.evaluate(() => Promise.all(document.querySelector('.ambience').getAnimations().map(a=>a.finished)))
    assert.equal(await page.isVisible('.torch'),false)
    assert.match(await valley(),/valley\.svg/)
    await page.evaluate(() => {
      const overlay = new Image()
      overlay.src = 'art/rooms/valley.svg'
      return overlay.decode()
    })
    await page.screenshot({path:join(tmpdir(),'scoundrel-escape.png')})
    assert.match(await page.textContent('#message'), /Final score: 30/)
    assert.equal(await page.locator('#track .done').count(),15)
    await page.getByRole('button',{name:'Play again'}).click()
    assert.doesNotMatch(await valley(),/valley\.svg/)
    assert.equal(await scene(),'dungeon')
    assert.equal(await page.isVisible('main'),true)
    const plays = selector => page.evaluate(selector => {
      const real = playClip
      const types = []
      playClip = type => {
        if (!muted) types.push(type)
        real(type)
      }
      document.querySelector(selector).click()
      playClip = real
      return types
    },selector)
    await page.evaluate(() => {
      game = Scoundrel.start(Scoundrel.cards.slice())
      render()
    })
    const back = '#options button:last-child'
    for (const [selector, ...types] of [
      ['#sound'], ['#sound','button'], ['#music','button'], ['#music','button'],
      ['#help','button'], [back,'button'], ['#win','win'], [back,'deal'],
      ['#card0','card'], [back,'button'], ['#avoid','avoid','deal'],
      ['#room .monster','card'], ['#options button:first-child','punch'],
      ['#restart','button'], [back,'deal'], ['h1 img']
    ]) assert.deepEqual(await plays(selector),types,selector)
    const settings = () => page.evaluate(() => [muted, music.muted, $('sound').title, $('music').title,
      $('zoom').value, $('room-offset').value, !$('developer').hidden])
    await page.click('#music')
    await page.reload()
    await page.evaluate(() => { document.getElementById('start').click() })
    assert.equal(await page.getAttribute('body','class'),'entering')
    assert.ok(await travelCount() > 0)
    assert.equal(await page.locator('.card').count(),0)
    await page.waitForSelector('.card')
    assert.equal(await page.getAttribute('body','class'),'')
    assert.deepEqual(await settings(),[false,true,'Mute sound effects','Enable music','101%','+0.5%',false])
    await page.click('#sound')
    await page.click('#music')
    await page.keyboard.press('d')
    await page.click('#room-up')
    await page.reload()
    await page.click('#start')
    await page.waitForSelector('.card')
    assert.deepEqual(await settings(),[true,false,'Enable sound effects','Mute music','101%','0%',true])
    await page.addInitScript(() => Object.defineProperty(window,'localStorage',{get() { throw new Error('blocked') }}))
    await page.reload()
    await page.click('#start')
    await page.waitForSelector('.card')
    assert.deepEqual(await settings(),[false,false,'Mute sound effects','Mute music','121%','+3%',false])
    await page.click('#sound')
    await page.evaluate(() => Object.keys(clips).forEach(playClip))
    assert.deepEqual(await heard(),[])
    assert.equal(await page.locator('.card').count(),4)
    assert.deepEqual(errors,[])
  } finally { await browser.close() }
}
test().catch(error => { console.error(error); process.exitCode=1 })
