import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

/**
 * 库文档（RyansRenderingKit、Vector3）的示例语法，单独占一行：
 *   @example 名字 说明    画面 + 代码
 *   @media 名字 说明      只有画面
 *   @snippet 名字         只有代码
 * 代码取自 docs/libs/RyansRenderingKit/examples/DocExamples.java 里同名的 region（v1/ 下的页面取自 v1/examples/DocExamplesV1.java），
 * 画面是 public/<库名>/media/ 下同名的 .webp（会动的另有 .mp4），库名取自页面所在的 docs/libs/<库名>/。
 * Vector3 没有示例代码，只用 @media。
 */
const DOCS = path.resolve(process.cwd(), 'docs/libs/RyansRenderingKit')
const SOURCE = path.join(DOCS, 'examples/DocExamples.java')
const SOURCE_V1 = path.join(DOCS, 'v1/examples/DocExamplesV1.java')
const PUBLIC = path.resolve(process.cwd(), 'docs/.vuepress/public')

const caches = new Map<string, { time: number, regions: Map<string, string> }>()

function regions(source: string): Map<string, string> {
  const time = statSync(source).mtimeMs
  const cached = caches.get(source)
  if (cached?.time === time) return cached.regions
  const found = new Map<string, string>()
  const lines = readFileSync(source, 'utf-8').split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const name = lines[i].match(/^\s*\/\/ region (\w+)\s*$/)?.[1]
    if (!name) continue
    const body: string[] = []
    while (++i < lines.length && !/^\s*\/\/ endregion\s*$/.test(lines[i])) body.push(lines[i])
    const indent = Math.min(...body.filter(l => l.trim()).map(l => l.match(/^ */)![0].length))
    found.set(name, `${body.map(l => l.slice(indent)).join('\n')}\n`)
  }
  caches.set(source, { time, regions: found })
  return found
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** 不是 1280×720 的图（界面截图）带上真实尺寸，按原比例显示 */
function size(file: string): string {
  const head = readFileSync(file).subarray(0, 30)
  const extended = head.toString('latin1', 12, 16) === 'VP8X'
  const width = extended ? head.readUIntLE(24, 3) + 1 : head.readUInt16LE(26) & 0x3FFF
  const height = extended ? head.readUIntLE(27, 3) + 1 : head.readUInt16LE(28) & 0x3FFF
  return width === 1280 && height === 720 ? '' : ` width="${width}" height="${height}"`
}

export function rrkExamples(md: any): void {
  md.block.ruler.before('fence', 'rrk_example', (state: any, startLine: number, _end: number, silent: boolean) => {
    const line = state.src.slice(state.bMarks[startLine] + state.tShift[startLine], state.eMarks[startLine])
    const match = line.match(/^@(example|media|snippet) (\w+)(?: (.+))?$/)
    if (!match) return false
    if (silent) return true
    const [, kind, name, alt = ''] = match

    const lib = (state.env.filePathRelative ?? '').match(/^libs[\\/]([^\\/]+)[\\/]/)?.[1] ?? 'RyansRenderingKit'
    const file = path.join(PUBLIC, lib, 'media', name)
    const html = (content: string) => { state.push('html_block', '', 0).content = content }
    if (kind !== 'snippet') {
      if (!existsSync(`${file}.webp`)) throw new Error(`${lib} 文档缺少画面：${name}`)
      const video = existsSync(`${file}.mp4`)
      const media = `<RrkMedia lib="${lib}" name="${name}" alt="${escape(alt)}"${video ? ' video' : ''}${size(`${file}.webp`)} />\n`
      html(kind === 'example' ? `<div class="rrk-example"><div class="rrk-example-grid">${media}<div class="rrk-example-code">\n` : media)
    }
    if (kind !== 'media') {
      const source = /[\\/]v1[\\/]/.test(state.env.filePathRelative ?? '') ? SOURCE_V1 : SOURCE
      const code = regions(source).get(name)
      if (!code) throw new Error(`${path.basename(source)} 里没有 region ${name}`)
      const fence = state.push('fence', 'code', 0)
      fence.info = 'java'
      fence.content = code
      fence.markup = '```'
      fence.map = [startLine, startLine + 1]
    }
    if (kind === 'example') html('</div></div></div>\n')
    state.line = startLine + 1
    return true
  }, { alt: ['paragraph', 'list'] })
}
