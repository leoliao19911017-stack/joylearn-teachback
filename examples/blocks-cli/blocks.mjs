// Each point is [column from the left, row from the front]. All blocks are one level high.
export function validate(lesson) {
  const { title, front, rounds, hint, finish } = lesson
  const text = x => typeof x === 'string' && x.trim() && !/[\u0000-\u001f]/.test(x)
  if (![title, hint, finish].every(text)) throw Error('标题、提示和收尾都需要写一句话。')
  if (!Number.isInteger(front) || front < 3 || front > 5) throw Error('前排可以摆 3 到 5 块。')
  if (!Array.isArray(rounds) || rounds.length !== 3 || rounds.some(r =>
    !text(r?.name) || !text(r?.ask) || !Number.isInteger(r.back) || r.back < 1 || r.back > front))
    throw Error('请填好三轮的名字、家长问句和后排所在列。')
  if (new Set(rounds.map(r => r.back)).size !== 3) throw Error('三轮的后排位置要各不相同。')
  return lesson
}

export function layout(width, back) {
  return [...Array.from({length:width}, (_,i) => [i+1,1]), [back,2]]
}

export function views(points) {
  const cols = points.map(([x]) => x)
  const rows = points.map(([,y]) => y)
  const w = Math.max(...cols), h = Math.max(...rows)
  const strip = (n, occupied) => Array.from({length:n}, (_,i) => occupied(i+1) ? '■' : '·').join('  ')
  return [
    strip(w, x => cols.includes(x)),
    strip(h, y => rows.includes(y)),
    Array.from({length:h}, (_,j) => strip(w, x => points.some(([a,b]) => a===x && b===h-j))).join('\n')
  ]
}

export function changed(from, to) {
  const a = views(from)
  return views(to).flatMap((v,i) => v === a[i] ? [] : [i+1])
}
