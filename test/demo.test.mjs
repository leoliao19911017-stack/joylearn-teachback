import test from 'node:test'
import assert from 'node:assert/strict'
import { build, collect } from '../scripts/build.mjs'
import { createSession } from '../src/engine.mjs'
import { validateScene } from '../src/scene.mjs'

test('每个课例能完整走通，也能单独进入最后一道题', async () => {
  for (const lesson of await collect()) {
    const game = createSession(lesson)
    const final = lesson.rounds.length - 1
    assert.throws(() => game.dispatch({type:'start', from: final + 1}))
    assert.throws(() => game.dispatch({type:'start', from: -1}))
    for (const from of [0, final]) {
      game.dispatch({type:'start', from})
      for (const round of lesson.rounds.slice(from)) {
        game.dispatch({type:'answer', index: round.correctIndex})
        game.dispatch({type:'reflect', value:'explained'})
      }
      const state = game.getState()
      assert.equal(state.phase, 'done')
      assert.deepEqual(state.results.map(r => r.id), lesson.rounds.slice(from).map(r => r.id))
      game.dispatch({type:'restart'})
    }
  }
})

test('拒绝不完整的插图配置，允许无插图的课程', () => {
  validateScene(undefined)
  for (const scene of [{kind:'blocks',back:4}, {kind:'directions', items:[]}, {kind:'clues'}, {kind:'other'}]) {
    assert.throws(() => validateScene(scene))
  }
})

test('课文中的标签无法提前关闭脚本', async () => {
  const data = await collect()
  data[0].intro = '</script><h2>示意文本</h2>'
  const html = await build(data)
  assert.equal(html.match(/<\/script>/gi).length, 1)
  assert.equal(html.includes('<h2>'), false)
})

test('生成的离线页可重建，没有外部脚本、字体或联网引用', async () => {
  const html = await build()
  assert.equal(html, await build())
  assert.ok(html.includes("default-src 'none'"))
  assert.doesNotMatch(html, /https?:|\bfetch\s*\(|\blocalStorage\b|\bXMLHttpRequest\b|\beval\s*\(/)
})
