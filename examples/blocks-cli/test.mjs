import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { layout, views, changed, validate } from './blocks.mjs'

const lesson=validate(JSON.parse(readFileSync(new URL('./lesson.json',import.meta.url),'utf8')))
const [a,b,c]=lesson.rounds.map(r=>r.back)
function run(keys, ...flags) {
  const result=spawnSync(process.execPath,['play.mjs',...flags],{
    input:keys.join('\n')+'\n',cwd:new URL('.',import.meta.url),encoding:'utf8',timeout:3000
  })
  assert.equal(result.status,0,result.stderr)
  return result.stdout
}
test('三种宽度，换任意两列后只有俯视图改变',()=>{
  for(let w=3;w<=5;w++) for(let i=1;i<=w;i++) for(let j=1;j<=w;j++){
    const from=layout(w,i), to=layout(w,j)
    assert.deepEqual(changed(from,to),i===j?[]:[3])
    assert.deepEqual(views(from).map(s=>s.match(/■/g).length),[w,2,w+1])
  }
})
test('无效题卡拒绝运行',()=>{
  assert.throws(()=>validate({...lesson,front:2}))
  assert.throws(()=>validate({...lesson,rounds:[lesson.rounds[0],...lesson.rounds.slice(0,2)]}))
})
test('亲子操作、不同摆法、线索、试错、回看、比较',()=>{
  const log=run(['','','0','?',b,'r','',a,'','',b,'',1,2,3])
  for (const text of ['家长问','碰到桌面',lesson.hint,'换个说法','两张一样','住进了积木']) assert.ok(log.includes(text))
  assert.equal(log.split('原图对上了').length-1,2)
})
test('隔天单人模式',()=>{
  const log=run(['','',c,''],'--solo','--tomorrow')
  assert.ok(log.includes(lesson.finish))
  assert.match(log,/玩偶问/)
  assert.doesNotMatch(log,/只拍一张照片/)
})
test('跳过、退出及关闭输入均无分数',()=>{
  assert.doesNotMatch(run(['','n','n']),/只拍一张照片|原图对上了/)
  assert.match(run(['q']),/下次再玩/)
  assert.match(run(['','','?']),/下次再玩/)
})
