import test from 'node:test'
import assert from 'node:assert/strict'
import { basename, dirname, join } from 'node:path'
import { checkText, scanTree } from '../scripts/check-public.mjs'

// 使用内存目录，保证测试数据不会落盘。
function scan(entries) {
  const root = 'release'
  const files = new Map([[root, null]])
  for (const [file, content] of Object.entries(entries)) {
    let parent = root
    for (const part of file.split('/')) {
      parent = join(parent, part)
      if (!files.has(parent)) files.set(parent, null)
    }
    files.set(parent, content)
  }
  const reads = []
  const io = {
    lstatSync(path) {
      const data = files.get(path)
      return {
        isDirectory: () => data === null,
        isFile: () => typeof data === 'string' || data instanceof Uint8Array,
        isSymbolicLink: () => data === 'link',
        size: data?.length ?? 0,
      }
    },
    readdirSync(path) {
      return [...files.keys()].filter(name => dirname(name) === path).map(name => basename(name))
    },
    readFileSync(path) {
      reads.push(path)
      const data = files.get(path)
      if (data === 'blocked') throw new Error('hidden detail')
      return Buffer.from(data)
    },
  }
  return { ...scanTree(root, io), reads }
}

test('允许公开仓库链接、许可证、静态矢量和课程文本', () => {
  const { findings, checked } = scan({
    'README.md': 'https://github.com/demo19991231-stack/example',
    'LICENSE': 'MIT License',
    'lessons/lesson.json': '{"title":"请你来讲"}',
    'art.svg': '<svg><use href="#lesson"/></svg>',
    '.git/config': 'blocked',
    'node_modules/package/readme.md': 'blocked',
  })
  assert.equal(checked, 4)
  assert.deepEqual(findings, [])
})

test('未跟踪文件、隐藏配置、压缩包、证书、备份和链接在读取前被拦截', () => {
  const { findings, reads } = scan({
    '.env.local': '', 'data/cache.sqlite-wal': '', 'local.key': '',
    'archive.tar.gz': '', 'src/helper.mjs': 'link', 'users.json': '',
    'nested/.git/config': '', 'node_modules': 'link', 'id_rsa': '',
    'huge.md': 'a'.repeat(1024 * 1024 + 1),
  })
  assert.deepEqual(reads, [])
  assert.deepEqual(findings.map(f => f.rule).sort(), [
    'local-config', 'data-export', 'certificate', 'archive', 'symlink',
    'data-export', 'local-config', 'symlink', 'credentials', 'oversize',
  ].sort())
})

test('常见凭证、路径和个人信息的报告只有相对位置与规则', () => {
  const samples = [
    ['key-material', ['-----BEGIN', 'PRIVATE', 'KEY-----'].join(' ')],
    ['cloud-credential', 'ghp_' + 'Z'.repeat(36)],
    ['cloud-credential', 'LTAI' + 'W'.repeat(20)],
    ['secret-assignment', ['"apiKey"', '"sample"'].join(':')],
    ['secret-assignment', ['DB_PASSWORD', 'sample'].join('=')],
    ['auth-header', ['Bearer', 'X'.repeat(28)].join(' ')],
    ['email', 'demo' + '@' + 'example.invalid'],
    ['phone', ['13', '0'.repeat(9)].join('')],
    ['local-path', ['Z:', 'work', 'note'].join('\\')],
    ['local-path', ['', 'home', 'example'].join('/')],
  ]
  for (const [rule, sample] of samples) {
    const result = checkText('intro.md', '第一行\n' + sample)
    assert.deepEqual(result, [{ file: 'intro.md', rule, line: 2 }])
    assert.ok(!JSON.stringify(result).includes(sample))
  }
})

test('二进制、嵌入文件、读取错误与文件名中的个人信息都阻止发布', () => {
  const address = 'demo' + '@' + 'example.invalid'
  const { findings } = scan({
    'notes.md': 'blocked',
    'bad.md': Uint8Array.of(255),
    'dump.txt': 'abc\0',
    'media.svg': '<svg><image href="file"/></svg>',
    'embedded.html': 'A'.repeat(600),
    ['temp/' + address + '.txt']: 'blocked',
  })
  assert.deepEqual(findings.map(f => f.rule).sort(), [
    'unreadable', 'invalid-utf8', 'binary', 'non-static-svg', 'embedded-file', 'sensitive-filename',
  ].sort())
  assert.ok(!JSON.stringify(findings).includes(address))
  assert.ok(!JSON.stringify(findings).includes('hidden detail'))
})
