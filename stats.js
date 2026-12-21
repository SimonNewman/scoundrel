// Keep lifetime totals, but only the ten most recent deals.
function createRunStats(getStorage = () => localStorage) {
  const key = 'scoundrel.stats.v1'
  const empty = () => ({ runs:0, wins:0, totalScore:0, bestScore:null, streak:0, bestStreak:0, recent:[] })
  let memory = empty()
  let temporary = false

  function read() {
    if (!temporary) {
      try {
        const data = JSON.parse(getStorage().getItem(key))
        if (!data) memory = empty()
        else if (['runs','wins','totalScore','streak','bestStreak'].every(k => Number.isInteger(data[k]))
            && Number.isInteger(data.bestScore) && Array.isArray(data.recent)
            && data.recent.every(run => run && Number.isInteger(run.room) && Number.isInteger(run.score))) {
          memory = data
        }
      } catch (error) {
        // Damaged JSON can be replaced on the next result.
        temporary = !(error instanceof SyntaxError)
      }
    }
    return memory
  }

  function record(game) {
    if (game.score === null) return
    const stats = read()
    const won = game.health > 0
    stats.runs++
    if (won) stats.wins++
    stats.totalScore += game.score
    stats.bestScore = Math.max(stats.bestScore ?? game.score, game.score)
    stats.streak = won ? stats.streak + 1 : 0
    stats.bestStreak = Math.max(stats.streak, stats.bestStreak)
    stats.recent.unshift({ won, score:game.score, room:game.turn, seed:game.seed })
    stats.recent.length = Math.min(stats.recent.length, 10)
    // After a storage failure, our in-memory totals may be missing another tab's runs.
    if (temporary) return
    try {
      getStorage().setItem(key, JSON.stringify(stats))
    } catch {
      temporary = true
    }
  }

  return { read, record, get temporary() { return temporary } }
}
if (typeof module !== 'undefined') module.exports = createRunStats
