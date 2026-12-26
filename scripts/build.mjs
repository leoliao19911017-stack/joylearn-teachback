import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { validateLesson } from '../src/engine.mjs'
import { validateScene } from '../src/scene.mjs'

const at = path => new URL('../' + path, import.meta.url)
const read = async path => (await readFile(at(path), 'utf8')).replaceAll('\r\n', '\n')
export async function collect() {
  const lessons = []
  const files = (await readdir(at('lessons/'))).filter(name => name.endsWith('.json')).sort()
  for (const file of files) {
    const data = JSON.parse(await read('lessons/' + file))
    if (file !== data.id + '.json') throw new Error(file + ' 的课程 id 与文件名不符')
    validateLesson(data)
    for (const round of data.rounds) validateScene(round.scene)
    lessons.push(data)
  }
  if (!lessons.length) throw new Error('至少需要一份课例')
  return lessons
}

// Data stays in JSON. Escape the HTML parser's script terminator even inside strings.
export async function build(lessons = null) {
  const content = JSON.stringify(lessons ?? await collect()).replaceAll('<', '\\u003c')
  const script = [await read('src/engine.mjs'), await read('demo/view.mjs'),
    'mount(' + content + ', createSession)'].join('\n')
  const css = await read('demo/style.css')
  const hash = value => createHash('sha256').update(value).digest('base64')
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash(script)}'; style-src 'sha256-${hash(css)}'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>换你来教 · JoyLearn</title>
<style>${css}</style>
</head>
<body>
<main><noscript>请用启用 JavaScript 的浏览器打开本文件。</noscript></main>
<script type="module">${script}</script>
<!--
${await read('LICENSE')}-->
</body>
</html>
`
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const html = await build()
  await mkdir(at('dist/'), { recursive: true })
  await writeFile(at('dist/joylearn.html'), html, 'utf8')
  console.log('请在浏览器打开 dist/joylearn.html')
}
