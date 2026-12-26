import test from 'node:test'
import assert from 'node:assert/strict'
import { createSession, validateLesson } from '../src/engine.mjs'

function lesson() {
  return {
    id: 'beacon',
    title: '灯光口令',
    goal: '用灯光告诉别人要往哪边走。',
    intro: '闪一下往左走，闪两下往右走。',
    rounds: [
      {
        id: 'read',
        prompt: '灯闪了两下，要往哪边走？',
        choices: ['左', '右'],
        correctIndex: 1,
        hint: '先拍手两次，再想想口令。',
        explanation: '闪两下对应右边。',
        teach: '请家长按你的口令转向。',
        ask: '我少数了一下，会往哪边走？',
        scene: { flashes: 2 }
      },
      {
        id: 'send',
        prompt: '想让船向左转，你要闪几下？',
        choices: ['一下', '两下', '三下'],
        correctIndex: 0,
        hint: '想想右转要闪几下。',
        explanation: '左转只闪一下。',
        teach: '请家长当船长，你来发信号。',
        ask: '想让船长原路不动，还缺哪条口令？'
      }
    ]
  }
}

test('校验成功返回原对象，并保留可选场景', () => {
  const input = lesson()
  assert.equal(validateLesson(input), input)
  assert.deepEqual(input, lesson())
})

test('拒绝缺少迁移轮、无效选项、重复标识和不完整的讲课任务', () => {
  for (const edit of [
    item => { item.title = '  ' },
    item => { item.rounds.pop() },
    item => { delete item.rounds[0] },
    item => { item.rounds[1].id = ' read ' },
    item => { item.rounds[1].choices = ['一个'] },
    item => { item.rounds[0].choices = ['左', ' 左 '] },
    item => { delete item.rounds[0].choices[0] },
    item => { item.rounds[0].correctIndex = 2 },
    item => { item.rounds[0].correctIndex = '1' },
    item => { item.rounds[0].scene = [] },
    item => { delete item.rounds[0].teach },
    item => { item.rounds[0].ask = '' }
  ]) {
    const item = lesson()
    edit(item)
    assert.throws(() => createSession(item), /课程|第 [12] 轮/)
  }
  assert.throws(() => validateLesson(null), /课程/)
})

test('一次答错不算使用提示，重试保留提示和次数，新一轮分别计数', () => {
  const { dispatch, getState } = createSession(lesson())
  assert.deepEqual(getState(), {
    phase: 'intro', index: 0, attempts: 0, hinted: false, results: []
  })
  dispatch({ type: 'start' })
  assert.deepEqual(dispatch({ type: 'answer', index: 0 }), {
    phase: 'retry', index: 0, attempts: 1, hinted: false, results: []
  })
  dispatch({ type: 'retry' })
  dispatch({ type: 'hint' })
  dispatch({ type: 'hint' })
  dispatch({ type: 'answer', index: 0 })
  assert.deepEqual(dispatch({ type: 'retry' }), {
    phase: 'try', index: 0, attempts: 2, hinted: true, results: []
  })
  assert.deepEqual(dispatch({ type: 'answer', index: 1 }), {
    phase: 'teach', index: 0, attempts: 3, hinted: true, results: []
  })
  const first = { id: 'read', attempts: 3, hinted: true, reflection: 'practice' }
  assert.deepEqual(dispatch({ type: 'reflect', value: 'practice' }), {
    phase: 'try', index: 1, attempts: 0, hinted: false, results: [first]
  })
  dispatch({ type: 'answer', index: 0 })
  assert.deepEqual(dispatch({ type: 'reflect', value: 'skipped' }), {
    phase: 'done', index: 1, attempts: 1, hinted: false,
    results: [first, { id: 'send', attempts: 1, hinted: false, reflection: 'skipped' }]
  })
})

test('任意轮数均由明确的自述推进，跳过或想练习不锁住课程', () => {
  const item = lesson()
  item.rounds.push({ ...item.rounds[0], id: 'review' })
  const { dispatch, getState } = createSession(item)
  dispatch({ type: 'start' })
  const reflections = ['skipped', 'practice', 'explained']
  item.rounds.forEach(({ correctIndex }, i) => {
    assert.equal(getState().index, i)
    dispatch({ type: 'answer', index: correctIndex })
    dispatch({ type: 'reflect', value: reflections[i] })
  })
  assert.equal(getState().phase, 'done')
  assert.deepEqual(getState().results.map(row => row.reflection), reflections)
})

test('先前的快照、外部编辑与其他会话不会改变当前会话', () => {
  const input = lesson()
  const { getState, dispatch } = createSession(input)
  const other = createSession(input)
  input.rounds[0].id = 'edited'
  input.rounds[0].choices.pop()
  input.rounds[0].correctIndex = 0
  input.rounds.pop()
  const before = dispatch({ type: 'start' })
  assert.equal(dispatch({ type: 'answer', index: 1 }).phase, 'teach')
  const after = dispatch({ type: 'reflect', value: 'explained' })
  assert.equal(before.phase, 'try')
  assert.deepEqual(before.results, [])
  after.phase = 'done'
  after.results[0].attempts = 99
  getState().results.length = 0
  assert.equal(getState().phase, 'try')
  assert.deepEqual(getState().results, [
    { id: 'read', attempts: 1, hinted: false, reflection: 'explained' }
  ])
  assert.equal(other.getState().phase, 'intro')
})

test('非法流转、无效输入和重复提交一律拒绝，且不修改状态', () => {
  const { dispatch, getState } = createSession(lesson())
  function reject(action) {
    const before = getState()
    assert.throws(() => dispatch(action), /操作|序号|反馈/)
    assert.deepEqual(getState(), before)
  }
  const answer = { type: 'answer', index: 1 }
  const reflect = { type: 'reflect', value: 'explained' }
  for (const action of [null, {}, { type: 'skip' }, answer, reflect]) reject(action)
  dispatch({ type: 'start' })
  reject({ type: 'start' })
  reject({ type: 'retry' })
  for (const index of [-1, 2, 0.5, NaN, '1', undefined]) reject({ type: 'answer', index })
  dispatch({ type: 'answer', index: 0 })
  reject(answer)
  dispatch({ type: 'retry' })
  dispatch(answer)
  reject(answer)
  reject({ type: 'hint' })
  reject({ type: 'reflect', value: 'mastered' })
  dispatch(reflect)
  reject(reflect)
  dispatch({ type: 'answer', index: 0 })
  dispatch(reflect)
  reject(reflect)
  reject(answer)
})

test('重开清空当前记录，不影响已返回的快照', () => {
  const { dispatch, getState } = createSession(lesson())
  const initial = getState()
  for (const stop of ['intro', 'try', 'retry', 'teach', 'done']) {
    for (const action of [
      { type: 'start' }, { type: 'hint' }, { type: 'answer', index: 0 },
      { type: 'retry' }, { type: 'answer', index: 1 },
      { type: 'reflect', value: 'explained' }, { type: 'answer', index: 0 },
      { type: 'reflect', value: 'practice' }
    ]) {
      if (getState().phase === stop) break
      dispatch(action)
    }
    const before = getState()
    assert.deepEqual(dispatch({ type: 'restart' }), initial)
    assert.equal(before.phase, stop)
  }
})
