import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { layout, views, changed, validate } from './blocks.mjs'

const flags = process.argv.slice(2)
const solo = flags.includes('--solo'), tomorrow = flags.includes('--tomorrow')
const write = console.log
const input = createInterface({input:process.stdin, terminal:false, crlfDelay:Infinity})
const lines = input[Symbol.asyncIterator]()
function clear() {
  process.stdout.write(process.stdout.isTTY ? '\x1b[2J\x1b[H' : '\n'.repeat(24))
}

async function ask(prompt) {
  write(prompt + '    n 跳过   q 结束')
  const {done,value} = await lines.next()
  if (done || value.trim().toLowerCase() === 'q') throw 'quit'
  return value.trim().toLowerCase()
}

function show(points) {
  const [,,top] = views(points)
  const [far,near] = top.split('\n')
  write('\n后排    '+far+'\n前排    '+near+'\n        '+points.slice(0,-1).map(p=>p[0]).join('  ')+'\n      ↑ 从这里看\n')
}

async function build(lesson,round) {
  const points = layout(lesson.front,round.back)
  let look = true
  while(true) {
    if (look) {
      clear()
      write(lesson.title+'  /  '+round.name)
      write(solo ? '看看摆法。记住之后，试着把它摆给玩偶看。' : '家长先背对屏幕。小老师看一眼，想想怎么让家长搭出来。')
      show(points)
      const cmd = await ask('记住了就按回车藏图。')
      clear()
      if (cmd==='n') return null
      write(solo ? '给玩偶讲一遍。说不出来也可以摆、指或画。' : '家长只听指挥来搭。小老师可以说、指或画。')
      write((solo?'玩偶问':'家长问')+'「'+round.ask+'」')
      look = false
    }
    const cmd = await ask('实际摆好后，后排那块在第几列？  1～'+lesson.front+'   0 摆法不同   ? 提示   r 再看')
    if (cmd==='n') return null
    if (cmd==='r') { look=true; continue }
    if (cmd==='?') { write(lesson.hint); continue }
    if (cmd==='0') { write('每块都要碰到桌面。先把前排摆满，再把剩下的一块放在某一块正后方。'); continue }
    const got=Number(cmd)
    if (!/^[1-5]$/.test(cmd) || got>lesson.front) { write('请用前排的列号。'); continue }
    if (got!==round.back) {
      write('你报的那一列比原图偏'+(got<round.back?'左':'右')+'。换个说法，指挥它再挪一挪。')
      continue
    }
    show(points)
    write('你报的位置和原图对上了。再和桌上的积木比一比。')
    write('从正面看，哪块挡住了后面那一块？可以用手指给对方看。')
    const next=await ask('说完或指完按回车。')
    if(next==='n') return null
    return points
  }
}

async function compare(oldPoints,newPoints) {
  const names=['正面','左面','上面']
  const [correct]=changed(oldPoints,newPoints)
  clear()
  write('两次摆法只有后排那一块换了位置。')
  while(true) {
    const cmd=await ask('只拍一张照片，哪个方向能看出变化？  1 正面  2 左面  3 上面   ? 提示')
    if (cmd==='n') return
    if (cmd==='?') { write('先把眼睛放到和桌面差不多高，再站起来看看。'); continue }
    if (!/^[123]$/.test(cmd)) continue
    const i=Number(cmd)-1
    write('从'+names[i]+'看\n第一次\n'+views(oldPoints)[i]+'\n第二次\n'+views(newPoints)[i])
    if (i+1===correct) {
      write('请指给对方看，哪一格空出来了？哪一格又住进了积木？')
      return
    }
    write('两张一样。想想这个角度藏住了什么，再试试。')
  }
}

try {
  const lesson=validate(JSON.parse(readFileSync(new URL('./lesson.json',import.meta.url),'utf8')))
  write('准备 '+(lesson.front+1)+' 块一样的积木或瓶盖。也可以在纸上画。')
  write('从左到右数列，前排靠近自己。'+(solo?'请一个玩偶来听。':'两个人坐同一侧。'))
  await ask('准备好了按回车。')
  if(tomorrow) {
    if (await build(lesson,lesson.rounds[2])) write(lesson.finish)
  } else {
    const first=await build(lesson,lesson.rounds[0])
    const second=await build(lesson,lesson.rounds[1])
    if (first && second) await compare(first,second)
    write('明天再来换一题。  node play.mjs --tomorrow'+(solo?' --solo':''))
  }
} catch(e) {
  if(e==='quit') write('下次再玩。')
  else { console.error(e.message); process.exitCode=1 }
} finally { input.close() }
