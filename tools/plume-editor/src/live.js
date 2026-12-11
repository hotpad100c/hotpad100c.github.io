// 编辑器内的“实时样式”，像 Discord 的输入框：
//   **文字** 直接显示成粗体，*文字* 斜体，~~文字~~ 删除线，`code` 行内码，# 标题放大；
//   标记符号（** * ~~ ` #）保留但调暗，光标移到哪里都能看到、能改。
// 另外给 plume 的语法上色：::: 容器的开头结尾和容器内部、@tab 行、==高亮==、!!隐秘文本!!、^上标^、
//   ::图标::、@[嵌入]、frontmatter。
import { Decoration, MatchDecorator, ViewPlugin } from '@codemirror/view'
import { RangeSetBuilder } from '@codemirror/state'
import { HighlightStyle } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'

// 颜色全部用博客的配色变量（见 style.css），深浅色自动跟随
export const blogHighlight = HighlightStyle.define([
  { tag: t.heading1, color: 'var(--brand-1)', fontWeight: '900', fontSize: '1.45em' },
  { tag: t.heading2, color: 'var(--brand-1)', fontWeight: '700', fontSize: '1.3em' },
  { tag: t.heading3, color: 'var(--brand-1)', fontWeight: '700', fontSize: '1.15em' },
  { tag: [t.heading4, t.heading5, t.heading6], color: 'var(--brand-1)', fontWeight: '700' },
  { tag: t.strong, fontWeight: '700', color: 'var(--text-1)' },
  { tag: t.emphasis, fontStyle: 'italic', color: 'var(--text-1)' },
  { tag: t.strikethrough, textDecoration: 'line-through', color: 'var(--text-2)' },
  { tag: [t.link, t.url], color: 'var(--brand-2)' },
  { tag: t.monospace, color: 'var(--brand-2)', background: 'var(--brand-soft)' },
  { tag: t.quote, color: 'var(--text-2)' },
  // 标记符号：调暗，但保留可见
  { tag: [t.processingInstruction, t.contentSeparator, t.meta], color: 'var(--text-3)', fontWeight: '400', fontStyle: 'normal' },
  { tag: t.list, color: 'var(--brand-3)' },
  { tag: [t.keyword, t.tagName], color: 'var(--brand-1)' },
  { tag: [t.string, t.attributeValue], color: 'var(--tip)' },
  { tag: t.comment, color: 'var(--text-3)', fontStyle: 'italic' },
])

// ---------- 行级：frontmatter、::: 容器、@tab ----------
const lineDeco = (cls) => Decoration.line({ class: cls })
const CACHE = new Map()
const deco = (cls) => CACHE.get(cls) || (CACHE.set(cls, lineDeco(cls)), CACHE.get(cls))

function buildLines(view) {
  const b = new RangeSetBuilder()
  const doc = view.state.doc
  let fmEnd = -1
  if (doc.lines > 1 && doc.line(1).text === '---') {
    for (let n = 2; n <= doc.lines; n++) if (doc.line(n).text.trim() === '---') { fmEnd = n; break }
  }
  const stack = [] // 已打开的容器，记录冒号个数
  let inCode = false
  for (let n = 1; n <= doc.lines; n++) {
    const line = doc.line(n)
    const text = line.text
    const cls = []
    if (n <= fmEnd) {
      cls.push('cm-plume-fm')
    } else if (/^\s*(```|~~~)/.test(text)) {
      inCode = !inCode
    } else if (!inCode) {
      const m = /^(:{3,})\s*(\S.*)?$/.exec(text)
      if (m) {
        if (m[2]) { stack.push(m[1].length); cls.push('cm-plume-fence', 'cm-plume-open') }
        else {
          // 结束行：弹出最近一个冒号数不大于它的容器
          for (let i = stack.length - 1; i >= 0; i--) if (stack[i] <= m[1].length) { stack.length = i; break }
          cls.push('cm-plume-fence')
        }
      } else if (/^@tab(:active)?(\s|$)/.test(text)) {
        cls.push('cm-plume-tab')
      }
    }
    if (stack.length && !cls.includes('cm-plume-open') && !cls.includes('cm-plume-fence')) cls.push('cm-plume-in')
    if (cls.length) b.add(line.from, line.from, deco(cls.join(' ')))
  }
  return b.finish()
}

const lines = ViewPlugin.fromClass(
  class {
    constructor(view) { this.decorations = buildLines(view) }
    update(u) { if (u.docChanged) this.decorations = buildLines(u.view) }
  },
  { decorations: (v) => v.decorations },
)

// ---------- 行内：plume 的行内语法 ----------
function matcher(regexp, cls) {
  const d = new MatchDecorator({ regexp, decoration: Decoration.mark({ class: cls }) })
  return ViewPlugin.define(
    (view) => ({
      decorations: d.createDeco(view),
      update(u) { this.decorations = d.updateDeco(u, this.decorations) },
    }),
    { decorations: (v) => v.decorations },
  )
}

export const plumeDecorations = [
  lines,
  matcher(/==[^=\n]+==/g, 'cm-plume-mark'),            // ==高亮==
  matcher(/!![^!\n]+!!/g, 'cm-plume-plot'),            // !!隐秘文本!!
  matcher(/\^[^\s^\]]+\^/g, 'cm-plume-sup'),           // ^上标^
  matcher(/::[\w:-]+::/g, 'cm-plume-icon'),            // ::mdi:home::
  matcher(/^@\[[\w-]+[^\]\n]*\]\([^)\n]*\)/gm, 'cm-plume-embed'), // @[pdf](…)
  matcher(/\[\^[^\]\n]+\]/g, 'cm-plume-sup'),          // [^1]
]
