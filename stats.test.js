const test = require('node:test')
const assert = require('node:assert/strict')
const createRunStats = require('./stats')

function fakeStorage(value = null) {
  return { getItem: () => value, setItem: (key, data) => { value = data } }
}

const win = { score:28, health:20, turn:15, seed:'ABC' }
const loss = { score:-35, health:-1, turn:9, seed:'XYZ' }

test('lifetime totals include replays, negative scores and the final potion bonus', () => {
  const storage = fakeStorage()
  const stats = createRunStats(() => storage)
  stats.record({score:null})
  assert.equal(stats.read().runs,0)
  stats.record(loss)
  assert.equal(stats.read().bestScore,-35)
  stats.record(win)
  stats.record(win)
  stats.record({...loss, score:0, health:0})
  const saved = createRunStats(() => storage).read()
  assert.equal(saved.runs,4)
  assert.equal(saved.totalScore,21)
  assert.equal(saved.wins,2)
  assert.equal(saved.bestScore,28)
  assert.equal(saved.bestStreak,2)
  assert.equal(saved.streak,0)
  assert.deepEqual(saved.recent[0],{score:0, room:9, seed:'XYZ', won:false})
})

test('only the newest ten seeds are retained while totals span all runs', () => {
  const storage = fakeStorage()
  const stats = createRunStats(() => storage)
  for (let i=1; i<=12; i++) stats.record({...win, seed:String(i)})
  const saved = stats.read()
  assert.equal(saved.runs,12)
  assert.equal(saved.streak,12)
  assert.equal(saved.recent.length,10)
  assert.equal(saved.recent[0].seed,'12')
  assert.equal(saved.recent.at(-1).seed,'3')
})

test('unavailable storage keeps results in memory', () => {
  const stats = createRunStats(() => { throw new Error('blocked') })
  stats.record(loss)
  stats.record(win)
  assert.equal(stats.temporary,true)
  assert.equal(stats.read().runs,2)
  assert.equal(stats.read().wins,1)
})

test('a failed read cannot overwrite existing results even if writes still work', () => {
  const storage = fakeStorage()
  createRunStats(() => storage).record(win)
  const stats = createRunStats(() => storage)
  const read = storage.getItem
  storage.getItem = () => { throw new Error('blocked') }
  stats.record(loss)
  storage.getItem = read
  assert.equal(stats.temporary,true)
  assert.equal(stats.read().totalScore,loss.score)
  assert.equal(createRunStats(() => storage).read().totalScore,win.score)
})

test('damaged data recovers and failed writes preserve the last saved stats', () => {
  const storage = fakeStorage('broken')
  const stats = createRunStats(() => storage)
  stats.record(win)
  assert.equal(stats.temporary,false)
  const write = storage.setItem
  storage.setItem = () => { throw new Error('full') }
  stats.record(loss)
  assert.equal(stats.temporary,true)
  assert.equal(stats.read().runs,2)
  assert.equal(stats.read().totalScore,-7)

  storage.setItem = write
  const otherTab = createRunStats(() => storage)
  otherTab.record(win)
  stats.record(loss)
  assert.equal(stats.read().runs,3)
  assert.equal(otherTab.read().runs,2)
  assert.equal(otherTab.read().wins,2)
})
