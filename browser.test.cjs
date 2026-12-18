const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const { tmpdir } = require('node:os')
const { join } = require('node:path')

async function test() {
  const browser = await chromium.launch({executablePath: process.env.CHROME})
  try {
    const page = await browser.newPage({reducedMotion:'reduce'})
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', msg => { if (['warning','error'].includes(msg.type())) errors.push(msg.text()) })
    await page.goto(pathToFileURL('index.html').href)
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
    assert.equal(longRun.at(-1),'vault')
    const scene = () => page.getAttribute('#scenery .current','id')
    const travelCount = () => page.locator('#scenery').evaluate(el=>el.getAnimations({subtree:true}).length)
    const ambientCount = () => page.locator('.ambience').evaluate(el=>el.getAnimations({subtree:true}).length)
    assert.equal(await ambientCount(),0)
    assert.equal(await scene(),'dungeon')
    for (const width of [1280,1920]) {
      await page.setViewportSize({width,height:width*9/16})
      await page.screenshot({path:join(tmpdir(),'scoundrel-'+width+'.png')})
      assert.equal(await page.locator('.card').count(),4)
      const rects = await page.locator(".card").evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()))
      assert.ok(rects.every(r => r.y === rects[0].y && r.height > 1.3*r.width))
      assert.equal(await page.evaluate(()=>document.fonts.check('20px Dungeon')),true)
      assert.equal(await page.evaluate(()=>document.body.scrollHeight<=innerHeight),true)
    }
    const beforeWin = await page.evaluate(()=>JSON.stringify(game))
    await page.click('#win')
    assert.equal(await page.textContent('#heading'),'Dungeon cleared!')
    assert.equal(await scene(),'escape')
    assert.equal(await page.isVisible('main'),false)
    assert.equal(await ambientCount(),0)
    await page.screenshot({path:join(tmpdir(),'scoundrel-escape-preview.png')})
    assert.equal(await page.locator('#track .done').count(),15)
    await page.getByRole('button',{name:'Back to game'}).click()
    assert.equal(await page.isVisible('main'),true)
    assert.equal(await page.evaluate(()=>JSON.stringify(game)),beforeWin)
    assert.equal(await scene(),'dungeon')
    const driftingCards = () => page.locator('.card .drift').evaluateAll(nodes =>
      nodes.filter(node => node.getAnimations().some(a => a.animationName === 'drift')).length)
    assert.equal(await driftingCards(),0)
    await page.focus('#card29')
    await page.keyboard.press('Enter')
    assert.equal(await page.isDisabled('#avoid'),true)
    assert.equal(await page.locator('#effects > *').count(),0)
    await page.hover('#card8')
    assert.match(await page.textContent('#hint'),/Weapon: 1 damage/)
    await page.click('#card8')
    await page.click('#options button:first-child')
    assert.equal(await page.textContent('#hp'),'19')
    await page.click('#card38')
    assert.equal(await page.textContent('#hp'),'20')
    assert.equal(await page.textContent('#turn'),'2')
    assert.equal(await scene(),'grove')
    assert.equal(await travelCount(),0)
    await page.click('#avoid')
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
    for (const [turn, motion] of [[1,'wisp'],[2,'firefly'],[3,'snow'],[5,'ember'],[6,'treasure']]) {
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
    await page.click('#developer summary')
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
      await page.click('#card'+id)
      await page.click('#options button:first-child')
    }
    assert.equal(await page.textContent('#heading'),'You have fallen')
    assert.equal(await scene(),'vault')
    await page.click('#options button')
    await page.evaluate(() => {
      game = Scoundrel.start([Scoundrel.cards[0],Scoundrel.cards[43]])
      game.turn = 15
      render()
    })
    await page.click('#card0')
    await page.click('#options button:first-child')
    await page.click('#card43')
    assert.equal(await page.textContent('#heading'),'Dungeon cleared!')
    assert.equal(await scene(),'escape')
    await page.evaluate(() => Promise.all(document.querySelector('.ambience').getAnimations().map(a=>a.finished)))
    assert.equal(await page.isVisible('.torch'),false)
    await page.screenshot({path:join(tmpdir(),'scoundrel-escape.png')})
    assert.match(await page.textContent('#message'), /Final score: 30/)
    assert.equal(await page.locator('#track .done').count(),15)
    await page.getByRole('button',{name:'Play again'}).click()
    assert.equal(await scene(),'dungeon')
    assert.equal(await page.isVisible('main'),true)
    assert.deepEqual(errors,[])
  } finally { await browser.close() }
}
test().catch(error => { console.error(error); process.exitCode=1 })
