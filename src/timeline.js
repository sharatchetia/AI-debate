const labels = {
  evidence: 'Reveal evidence',
  twist: 'Plot twist',
  rule: 'Change a rule',
  secret: 'Secret message',
  alliance: 'Secret alliance',
  deal: 'Offer a deal',
  betrayal: 'Betrayal opportunity',
  question: 'Question the host',
  dilemma: 'Hard decision',
  countdown: 'Countdown',
  character: 'New character',
  objection: 'Allow objection',
  eliminate: 'Eliminate',
  vote: 'Voting round',
  final: 'Final arguments',
  judge: 'Call the judge',
  verdict: 'Final verdict',
}

export const label = (type) =>
  labels[type] ||
  {
    host: 'Host',
    line: 'Dialogue',
    score: 'Score',
    mood: 'Expression',
    result: 'Ballot result',
    answer: 'Private decision',
    ballot: 'Ballot',
    stop: 'Stopped',
    interrupt: 'Interruption',
    call: 'Judgement',
    ruling: 'Judge',
    skip: 'Passed',
  }[type] ||
  type
export const nameOf = (cfg, id) => cfg.contestants.find((c) => c.id === id)?.name
export const speaker = (cfg, e) => nameOf(cfg, e.who) || e.as || label(e.type)
export const active = (cfg, s) => cfg.contestants.filter((c) => !s.out.includes(c.id))
export function history(log) {
  const s = {
    turn: 0,
    round: 1,
    spoken: [],
    out: [],
    scores: {},
    moods: {},
    characters: [],
    final: null,
    vote: null,
  }
  for (const e of log) {
    if (e.round) s.round = e.round
    switch (e.type) {
      case 'line':
      case 'skip':
        s.turn = e.turn
        if (s.spokenRound !== e.round) {
          s.spoken = []
          s.spokenRound = e.round
        }
        s.spoken.push(e.who)
        if (s.dilemma) s.dilemma = s.dilemma.filter((id) => id !== e.who)
        if (s.final) s.final = s.final.filter((id) => id !== e.who)
        break
      case 'character':
        s.characters.push(e.text)
        break
      case 'question':
        s.question = true
        break
      case 'host':
        s.question = false
        break
      case 'dilemma':
        s.dilemma = [...e.ids]
        break
      case 'objection':
        s.objection = e.target
        break
      case 'rebuttal':
      case 'interrupt':
        s.objection = false
        break
      case 'countdown':
        s.timer = e
        break
      case 'eliminate':
        s.out.push(e.target)
        if (s.final) s.final = s.final.filter((id) => id !== e.target)
        break
      case 'mood':
        s.moods[e.target] = e.mood
        break
      case 'score':
        s.scores[e.target] = (s.scores[e.target] || 0) + e.delta
        break
      case 'final':
        s.final = [...e.ids]
        break
      case 'vote':
        s.vote = { hidden: e.hidden, ids: e.ids, votes: {} }
        break
      case 'ballot':
        if (s.vote) s.vote.votes[e.who] = e.target
        break
      case 'result':
        s.vote = null
        break
      case 'call':
        s.called = true
        break
      case 'ruling':
        s.scores[e.target] = e.score
        break
      case 'verdict':
        s.winner = e.target
        s.closed = true
        break
      case 'stop':
        s.closed = true
        break
    }
  }
  return s
}
export function nextSeat(cfg, s) {
  let seats = active(cfg, s)
  if (cfg.order === 'Reverse order') seats.reverse()
  if (s.final) seats = seats.filter((c) => s.final.includes(c.id))
  const remaining = seats.filter((c) => !s.spoken.includes(c.id))
  const round = s.round + (!remaining.length && s.turn > 0 ? 1 : 0)
  return {
    round,
    choices:
      s.turn >= cfg.maxTurns || round > cfg.maxRounds || s.closed || s.called
        ? []
        : remaining.length
          ? remaining
          : seats,
  }
}

// The only projection permitted in a recording, transcript or published replay.
export function program(run) {
  const { title, scenario, courtroom, contestants } = run.cfg
  return {
    mode: run.mode,
    cfg: {
      title,
      scenario,
      courtroom,
      contestants: contestants.map(({ id, name, color }) => ({ id, name, color })),
    },
    log: run.log
      .filter((e) => !e.private)
      .map(({ type, text, who, as, target, round, turn, delta, mood, seconds, ids, hidden, score }) => ({
        type,
        text,
        who,
        as,
        target,
        round,
        turn,
        delta,
        mood,
        seconds,
        ids,
        hidden,
        score,
      })),
  }
}
export function wrap(text, width = 38) {
  const lines = []
  let line = ''
  for (const word of text.trim().split(/\s+/u)) {
    if (line && [...(line + ' ' + word)].length > width) {
      lines.push(line)
      line = ''
    }
    let chars = [...word]
    while (chars.length > width) lines.push(chars.splice(0, width).join(''))
    line += (line ? ' ' : '') + chars.join('')
  }
  if (line) lines.push(line)
  return lines
}
export function segments(text, width = 38) {
  const lines = wrap(text, width),
    chunks = []
  for (let i = 0; i < lines.length; i += 2) chunks.push(lines.slice(i, i + 2).join('\n'))
  return chunks
}
export const duration = (text) =>
  Math.max(1800, Math.ceil(Math.max(text.trim().split(/\s+/).length * 400, text.length * 52)))
export function track(show, from = 0, to = show.log.length - 1, speed = 1) {
  const frames = []
  let ms = 0
  show.log.forEach((e, i) => {
    if (i < from || i > to) return
    const chunks = segments(e.text, /[MW]{5}|[^\u0000-\u024F\u2000-\u20ff]/u.test(e.text) ? 28 : 38)
    chunks.forEach((text, page) => {
      const start = ms
      ms += Math.round(duration(text) / speed)
      frames.push({ i, page, text, start, end: ms })
    })
  })
  return frames
}
const stamp = (ms) =>
  [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':') +
  ',' +
  String(ms % 1000).padStart(3, '0')
export function transcript(show, kind, from, to, speed = 1) {
  const lines = show.log
    .slice(from, to + 1)
    .filter((e) => e.type !== 'mood')
    .map((e) => ({ ...e, speaker: speaker(show.cfg, e) }))
  if (kind === 'json')
    return JSON.stringify({ title: show.cfg.title, mode: show.mode, transcript: lines }, null, 2)
  if (kind === 'srt')
    return track(show, from, to, speed)
      .filter((f) => show.log[f.i].type !== 'mood')
      .map((f, i) => `${i + 1}\n${stamp(f.start)} --> ${stamp(f.end)}\n${f.text}\n`)
      .join('\n')
  return lines.map((e) => e.speaker + ': ' + e.text).join('\n\n')
}
