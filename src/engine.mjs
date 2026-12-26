// The core handles decisions only. A renderer owns the scene, text and input.
const reflections = new Set(['explained', 'practice', 'skipped'])

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function requireText(value, field) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new TypeError(`${field} 必须是非空文本`)
  }
}

function validIndex(index, count) {
  return Number.isInteger(index) && index >= 0 && index < count
}

/** Validate a lesson without changing it. The optional scene belongs to the renderer. */
export function validateLesson(lesson) {
  if (!isRecord(lesson)) throw new TypeError('课程必须是对象')
  for (const key of ['id', 'title', 'goal', 'intro']) {
    requireText(lesson[key], `课程的 ${key}`)
  }
  if (!Array.isArray(lesson.rounds) || lesson.rounds.length < 2) {
    throw new TypeError('课程至少需要两轮，先尝试，再换情境')
  }
  const ids = new Set()
  for (const [index, round] of lesson.rounds.entries()) {
    const label = `第 ${index + 1} 轮`
    if (!isRecord(round)) throw new TypeError(`${label} 必须是对象`)
    for (const key of ['id', 'prompt', 'hint', 'explanation', 'teach', 'ask']) {
      requireText(round[key], `${label}的 ${key}`)
    }
    if (ids.has(round.id.trim())) throw new TypeError(`${label}的 id 重复`)
    ids.add(round.id.trim())
    if (!Array.isArray(round.choices) || round.choices.length < 2) {
      throw new TypeError(`${label}至少需要两个选项`)
    }
    const labels = new Set()
    for (const choice of round.choices) {
      requireText(choice, `${label}的选项`)
      if (labels.has(choice.trim())) throw new TypeError(`${label}的选项重复`)
      labels.add(choice.trim())
    }
    if (!validIndex(round.correctIndex, round.choices.length)) {
      throw new RangeError(`${label}的 correctIndex 必须是从零开始的有效选项序号`)
    }
    if (round.scene !== undefined && !isRecord(round.scene)) {
      throw new TypeError(`${label}的 scene 必须是对象`)
    }
  }
  return lesson
}

function initialState() {
  return { phase: 'intro', index: 0, attempts: 0, hinted: false, results: [] }
}

/** Create an independent, in-memory session. No recording, timers or persistence. */
export function createSession(lesson) {
  // Keep only primitive values needed for grading. Editing a lesson later
  // cannot change the answer key of an already running session.
  const rounds = validateLesson(lesson).rounds.map(({ id, choices, correctIndex }) => ({
    id, count: choices.length, correctIndex
  }))
  let state = initialState()

  function getState() {
    return { ...state, results: state.results.map(row => ({ ...row })) }
  }

  function requirePhase(phase) {
    if (state.phase !== phase) throw new Error('当前阶段无法执行此操作')
  }

  function dispatch(action) {
    if (!isRecord(action)) throw new TypeError('操作必须是对象')
    const round = rounds[state.index]
    switch (action.type) {
      case 'restart':
        state = initialState()
        break
      case 'start':
        requirePhase('intro')
        if (action.from !== undefined) {
          if (!validIndex(action.from, rounds.length)) throw new RangeError('起始轮次无效')
          state.index = action.from
        }
        state.phase = 'try'
        break
      case 'hint':
        requirePhase('try')
        state.hinted = true
        break
      case 'answer':
        requirePhase('try')
        if (!validIndex(action.index, round.count)) {
          throw new RangeError('请选择有效的选项序号')
        }
        state.attempts++
        state.phase = action.index === round.correctIndex ? 'teach' : 'retry'
        break
      case 'retry':
        requirePhase('retry')
        state.phase = 'try'
        break
      case 'reflect':
        requirePhase('teach')
        if (!reflections.has(action.value)) throw new TypeError('请选择有效的讲解反馈')
        // A self-report records the child's choice, never an automatic mastery score.
        state.results.push({
          id: round.id, attempts: state.attempts, hinted: state.hinted, reflection: action.value
        })
        if (state.index === rounds.length - 1) {
          state.phase = 'done'
        } else {
          state.index++
          state.attempts = 0
          state.hinted = false
          state.phase = 'try'
        }
        break
      default:
        throw new TypeError('未知的操作类型')
    }
    return getState()
  }

  return { getState, dispatch }
}
