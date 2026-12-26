// 扫描本地发布目录，包括未跟踪文件和被忽略的文件。不会访问网络或读取 Git 历史。
import * as fs from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const maxBytes = 1024 * 1024
const utf8 = new TextDecoder('utf-8', { fatal: true })

const filenames = [
  ['local-config', /^(?:\.env(?:[.-].*)?|\.npmrc|\.pypirc|\.netrc|\.git-credentials|\.ssh|\.aws|\.azure|\.config|\.git|\.gitmodules)$/i],
  ['credentials', /(?:^|[._-])(?:id_rsa|id_ed25519|credentials?|secrets?|private[-_]?key|passwords?|tokens?|service[-_]?account)(?:[._-]|$)/i],
  ['certificate', /\.(?:pem|key|crt|cer|csr|der|p12|pfx|jks|keystore|p7b|p8|ppk|pub)(?:\.|$)/i],
  ['data-export', /(?:\.(?:db|sqlite3?|sql|dump|log|csv|jsonl|bak|har|xlsx?)(?:[.-]|$)|^(?:users?|sessions|orders|customers?|contacts)(?:[._-]|$))/i],
  ['archive', /\.(?:zip|tar|tgz|gz|bz2|xz|zst|7z|rar|jar|war|iso)(?:\.|$)/i],
]
const textFile = /^(?:LICENSE|NOTICE|\.gitignore|\.gitattributes|\.editorconfig|.+\.(?:js|mjs|cjs|ts|json|html|css|svg|md|txt|ya?ml))$/i

const patterns = [
  ['key-material', /-----BEGIN [A-Z0-9 ]*(?:PRIVATE KEY|CERTIFICATE|PUBLIC KEY)-----/],
  ['cloud-credential', /(?:AKIA|ASIA)[A-Z0-9]{16}|LTAI[A-Za-z0-9]{16,}|AIza[\w-]{35}|(?:github_pat_|gh[pousr]_|glpat-|sk-|re_|xox[baprs]-)[A-Za-z0-9_-]{20,}/],
  ['secret-assignment', /(?:^|[^a-z0-9])(?:api[-_]?key|access[-_]?key(?:[-_]?id)?|(?:access|refresh|auth)[-_]?token|token|(?:app|client|key|access[-_]?key)[-_]?secret|secret|password|passwd|authorization)["']?\s*[:=]\s*["']?[^\s"'{}()[\],;]+/i],
  ['auth-header', /\b(?:bearer|basic)\s+[A-Za-z0-9+/_=-]{12,}/i],
  ['signed-token', /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/],
  ['url-credentials', /[a-z][\w+.-]{0,24}:\/\/[^/:\s@]{1,256}:[^/\s@]+@/i],
  ['email', /[a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,253}\.[a-z]{2,}/i],
  ['phone', /(?:^|\D)(?:(?:\+?86|0086)[ -]?)?1[3-9]\d[ -]?\d{4}[ -]?\d{4}(?!\d)/],
  ['local-path', /(?:\bfile:\/\/|(?:^|[^\w])(?:[a-z]:[\\/]|\\\\[\w.-]+\\[\w.-]+|\/(?:Users|home|root|tmp|var|mnt|opt|srv|etc|Volumes)\/))/i],
  ['embedded-file', /data:[^,\s]{0,128};base64,|[A-Za-z0-9+/]{512,}/i],
]

function sensitiveName(name) {
  return patterns.some(([, pattern]) => pattern.test(name))
}

// 只返回相对路径、规则与可选行号，禁止携带命中文本或原始异常。
export function checkText(file, text) {
  const findings = []
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text)) return [{ file, rule: 'binary' }]
  if (/\.svg$/i.test(file) && /<!ENTITY|<\s*(?:script|image|foreignObject)\b|\bon\w+\s*=|\bhref\s*=\s*["'](?!#)/i.test(text)) {
    findings.push({ file, rule: 'non-static-svg' })
  }
  for (const [rule, pattern] of patterns) {
    const hit = pattern.exec(text)
    if (hit) {
      const offset = hit.index + (hit[0].startsWith('\n') ? 1 : 0)
      findings.push({ file, rule, line: text.slice(0, offset).split('\n').length })
    }
  }
  return findings
}

export function scanTree(directory = root, io = fs) {
  let checked = 0
  const findings = []
  function visit(path, file) {
    try {
      const stat = io.lstatSync(path)
      if (stat.isSymbolicLink()) return findings.push({ file, rule: 'symlink' })
      if (file === '.git') return
      if (!stat.isFile() && !stat.isDirectory()) return findings.push({ file, rule: 'special-file' })
      const name = file.split('/').at(-1)
      if (stat.isDirectory() && name === 'node_modules') return
      const forbidden = filenames.find(([, re]) => re.test(name))
      if (forbidden) return findings.push({ file, rule: forbidden[0] })
      if (stat.isDirectory()) {
        for (const entry of io.readdirSync(path).sort()) {
          const prefix = file ? file + '/' : ''
          if (sensitiveName(entry)) {
            findings.push({ file: prefix + '[redacted]', rule: 'sensitive-filename' })
          } else {
            visit(join(path, entry), prefix + entry)
          }
        }
        return
      }
      if (!textFile.test(name)) return findings.push({ file, rule: 'unexpected-type' })
      if (stat.size > maxBytes) return findings.push({ file, rule: 'oversize' })
      const bytes = io.readFileSync(path)
      let text
      try { text = utf8.decode(bytes) }
      catch { return findings.push({ file, rule: 'invalid-utf8' }) }
      checked++
      findings.push(...checkText(file, text))
    } catch {
      findings.push({ file: file || '.', rule: 'unreadable' })
    }
  }
  visit(directory, '')
  return { checked, findings }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { checked, findings } = scanTree()
  for (const issue of findings) console.error(JSON.stringify(issue))
  if (findings.length || !checked) process.exitCode = 1
  console.log('已检查 %d 份文本，发现 %d 项待处理。', checked, findings.length)
}
