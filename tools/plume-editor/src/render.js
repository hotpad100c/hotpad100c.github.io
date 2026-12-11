import MarkdownIt from 'markdown-it'
import container from 'markdown-it-container'
import mark from 'markdown-it-mark'
import sub from 'markdown-it-sub'
import sup from 'markdown-it-sup'
import footnote from 'markdown-it-footnote'
import taskLists from 'markdown-it-task-lists'
import DOMPurify from 'dompurify'
import katex from 'katex'
import 'katex/dist/katex.min.css'

// 预览：用 markdown-it 近似 plume（md-power）的渲染。结构和交互尽量对齐（时间线、折叠面板、步骤、文件树、
// 标签页、npm-to、卡片、字段、聊天等都会真正渲染），但样式是编辑器自己的，视频等嵌入只显示占位；
// 自定义 Vue 组件也不会执行。真实效果以部署后的页面为准。
const md = new MarkdownIt({ html: false, linkify: true, breaks: false })
md.use(mark).use(sub).use(sup).use(footnote).use(taskLists, { enabled: false })

const esc = md.utils.escapeHtml
const nameOf = (info, name) => info.trim().slice(name.length).trim()

// key="value" key=value key（布尔）
function parseAttrs(str) {
  const out = {}
  const re = /([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'|(\S+)))?/g
  let m
  while ((m = re.exec(str || ''))) out[m[1]] = m[2] ?? m[3] ?? m[4] ?? true
  return out
}
const safeColor = (v) => (typeof v === 'string' && /^[#\w(),.%\s-]+$/.test(v) ? v : '')
const safeNum = (v) => (/^\d+(\.\d+)?$/.test(String(v)) ? String(v) : '')

// ---------- 提示块：::: tip / note / info / warning / danger / caution / important ----------
for (const name of ['tip', 'info', 'warning', 'danger', 'note', 'caution', 'important']) {
  md.use(container, name, {
    render(tokens, idx) {
      const t = tokens[idx]
      if (t.nesting !== 1) return '</div>\n'
      return `<div class="callout callout-${name}"><p class="callout-title">${esc(nameOf(t.info, name) || name.toUpperCase())}</p>\n`
    },
  })
}

// ---------- 折叠块：::: details 标题 ----------
md.use(container, 'details', {
  render(tokens, idx) {
    const t = tokens[idx]
    return t.nesting === 1 ? `<details class="plume-details"><summary>${esc(nameOf(t.info, 'details') || '详情')}</summary>\n` : '</details>\n'
  },
})

// ---------- 对齐：::: left / center / right / justify ----------
for (const name of ['left', 'center', 'right', 'justify']) {
  md.use(container, name, {
    render: (tokens, idx) => (tokens[idx].nesting === 1 ? `<div style="text-align:${name}">\n` : '</div>\n'),
  })
}

// ---------- 结构化容器 ----------
// 这些容器先由 markdown-it-container 解析成 token，再在下面的 core 规则里按各自的结构改写成 HTML。
const STRUCTURAL = [
  'timeline', 'collapse', 'steps', 'file-tree', 'tabs', 'code-tabs', 'npm-to',
  'card', 'card-grid', 'card-masonry', 'field', 'field-group', 'chat',
  'demo-wrapper', 'flex', 'table', 'code-tree',
]
for (const name of STRUCTURAL) {
  const isTabs = name === 'tabs' || name === 'code-tabs'
  md.use(container, name, {
    validate: isTabs ? (params) => new RegExp(`^${name}(#\\S+)?$`).test(params.trim()) : undefined,
    // 正常不会用到：改写失败或没有被改写时的兜底
    render: (tokens, idx) =>
      tokens[idx].nesting === 1 ? `<div class="plume-block"><span class="plume-tag">${name}</span>\n` : '</div>\n',
  })
}

// @tab / @tab:active 段落：记在 token.meta 上，标签页容器据此分栏
md.core.ruler.after('inline', 'plume-tab-marker', (state) => {
  for (const tok of state.tokens) {
    if (tok.type !== 'inline') continue
    const m = /^@tab(:active)?\s*(.*)$/.exec(tok.content)
    if (m) tok.meta = { tabLabel: m[2] || '标签', active: !!m[1] }
  }
})
// 不在标签页容器里的 @tab：显示成小标题
const defaultParagraphOpen = md.renderer.rules.paragraph_open
  || ((tokens, idx, opts, env, self) => self.renderToken(tokens, idx, opts))
const defaultParagraphClose = md.renderer.rules.paragraph_close
  || ((tokens, idx, opts, env, self) => self.renderToken(tokens, idx, opts))
md.renderer.rules.paragraph_open = (tokens, idx, opts, env, self) => {
  const inline = tokens[idx + 1]
  if (inline && inline.meta && inline.meta.tabLabel !== undefined) {
    inline.children = []
    inline.content = ''
    return `<div class="tab-label">${esc(inline.meta.tabLabel)}</div>`
  }
  return defaultParagraphOpen(tokens, idx, opts, env, self)
}
md.renderer.rules.paragraph_close = (tokens, idx, opts, env, self) => {
  const inline = tokens[idx - 1]
  if (inline && inline.meta && inline.meta.tabLabel !== undefined) return ''
  return defaultParagraphClose(tokens, idx, opts, env, self)
}


// ---------- 代码块标注（Shiki notation）：// [!code ++] / -- / focus / highlight / error / warning ----------
const NOTE = /\s*(?:\/\/|#|--|;|\/\*|<!--)\s*\[!code\s+([\w+-]+)(?::(\d+))?\]\s*(?:\*\/|-->)?\s*$/
const NOTE_CLASS = { '++': 'diff add', '--': 'diff remove', focus: 'focus', highlight: 'highlighted', hl: 'highlighted', error: 'highlighted error', warning: 'highlighted warning' }
const defaultFence = md.renderer.rules.fence
md.renderer.rules.fence = (tokens, idx, opts, env, self) => {
  const tok = tokens[idx]
  const lines = tok.content.replace(/\n$/, '').split('\n')
  const classes = lines.map(() => [])
  let any = false
  lines.forEach((line, i) => {
    const m = NOTE.exec(line)
    if (!m || !NOTE_CLASS[m[1]]) return
    any = true
    lines[i] = line.slice(0, m.index)
    const n = m[2] ? Math.max(1, +m[2]) : 1
    for (let k = i; k < Math.min(lines.length, i + n); k++) classes[k].push(NOTE_CLASS[m[1]])
  })
  if (!any) return defaultFence(tokens, idx, opts, env, self)
  const anyFocus = classes.some((c) => c.includes('focus'))
  const body = lines
    .map((l, i) => `<span class="line ${classes[i].join(' ')}">${esc(l)}</span>`)
    .join('\n')
  const lang = tok.info.trim().split(/\s+/)[0]
  return `<pre class="${anyFocus ? 'has-focused ' : ''}has-notes"${lang ? ` data-lang="${esc(lang)}"` : ''}><code>${body}\n</code></pre>\n`
}

// ---------- GitHub 提示：> [!NOTE] ----------
const ALERTS = ['note', 'tip', 'important', 'warning', 'caution']
md.core.ruler.after('block', 'plume-github-alert', (state) => {
  const toks = state.tokens
  for (let i = 0; i < toks.length; i++) {
    if (toks[i].type !== 'blockquote_open') continue
    const inline = toks[i + 2]
    const m = inline && inline.type === 'inline' && /^\[!(\w+)\]\s*/.exec(inline.content)
    if (!m || !ALERTS.includes(m[1].toLowerCase())) continue
    const kind = m[1].toLowerCase()
    toks[i].tag = 'div'
    toks[i].attrSet('class', `callout callout-${kind}`)
    for (let j = i + 1; j < toks.length; j++) {
      if (toks[j].type === 'blockquote_close' && toks[j].level === toks[i].level) { toks[j].tag = 'div'; break }
    }
    inline.content = inline.content.slice(m[0].length)
    const title = new state.Token('html_block', '', 0)
    title.content = `<p class="callout-title">${kind.toUpperCase()}</p>\n`
    toks.splice(i + 1, 0, title)
  }
})

// ---------- 行内：!!隐秘文本!! 和 ::图标:: ----------
md.inline.ruler.before('emphasis', 'plume-plot', (state, silent) => {
  const src = state.src
  const start = state.pos
  if (src.charCodeAt(start) !== 0x21 || src.charCodeAt(start + 1) !== 0x21) return false
  const end = src.indexOf('!!', start + 2)
  if (end < 0 || end === start + 2) return false
  if (!silent) {
    state.push('plot_open', 'span', 1).attrSet('class', 'plume-plot')
    const t = state.push('text', '', 0)
    t.content = src.slice(start + 2, end)
    state.push('plot_close', 'span', -1)
  }
  state.pos = end + 2
  return true
})
md.inline.ruler.before('emphasis', 'plume-icon', (state, silent) => {
  const p = state.pos
  if (state.src.charCodeAt(p) !== 0x3a || state.src.charCodeAt(p + 1) !== 0x3a) return false
  const m = /^::(\w[\w:-]*)::/.exec(state.src.slice(p))
  if (!m) return false
  if (!silent) state.push('plume_icon', 'span', 0).content = m[1]
  state.pos += m[0].length
  return true
})
md.renderer.rules.plume_icon = (tokens, idx) =>
  `<span class="pl-icon" title="图标 ${esc(tokens[idx].content)}（预览里不加载图标）">◆ ${esc(tokens[idx].content)}</span>`


// ---------- 数学公式：$行内$ 与 $$块级$$（KaTeX，和 plume 一样） ----------
function tex(src, display) {
  try { return katex.renderToString(src, { displayMode: display, throwOnError: false, output: 'html' }) }
  catch (e) { return `<code class="math-error">${esc(src)}</code>` }
}
md.inline.ruler.after('escape', 'plume-math', (state, silent) => {
  const src = state.src
  const p = state.pos
  if (src.charCodeAt(p) !== 0x24) return false
  const dbl = src.charCodeAt(p + 1) === 0x24
  const d = dbl ? '$$' : '$'
  const from = p + d.length
  if (!dbl && /\s/.test(src[from] || ' ')) return false
  let end = from
  for (;;) {
    end = src.indexOf(d, end)
    if (end < 0) return false
    if (src[end - 1] === '\\') { end += 1; continue }
    break
  }
  if (end === from) return false
  if (!dbl && (/\s/.test(src[end - 1]) || /\d/.test(src[end + 1] || ''))) return false
  if (!silent) {
    const t = state.push('plume_math', 'span', 0)
    t.content = src.slice(from, end)
    t.meta = { display: dbl }
  }
  state.pos = end + d.length
  return true
})
md.renderer.rules.plume_math = (tokens, idx) => tex(tokens[idx].content, !!tokens[idx].meta?.display)
md.block.ruler.before('fence', 'plume-math-block', (state, startLine, endLine, silent) => {
  let pos = state.bMarks[startLine] + state.tShift[startLine]
  let max = state.eMarks[startLine]
  if (state.sCount[startLine] - state.blkIndent >= 4) return false
  if (state.src.slice(pos, pos + 2) !== '$$') return false
  const first = state.src.slice(pos + 2, max)
  let body = ''
  let line = startLine
  let found = false
  if (first.trim().endsWith('$$')) { body = first.trim().slice(0, -2); found = true }
  else {
    if (first.trim()) body = first + '\n'
    while (++line < endLine) {
      pos = state.bMarks[line] + state.tShift[line]
      max = state.eMarks[line]
      const text = state.src.slice(pos, max)
      if (text.trim().endsWith('$$')) { body += text.trim().slice(0, -2); found = true; break }
      body += text + '\n'
    }
  }
  if (!found) return false
  if (silent) return true
  state.line = line + 1
  const t = state.push('plume_math_block', 'div', 0)
  t.content = body.trim()
  t.map = [startLine, state.line]
  t.block = true
  return true
}, { alt: ['paragraph', 'reference', 'blockquote', 'list'] })
md.renderer.rules.plume_math_block = (tokens, idx) => `<div class="math-block">${tex(tokens[idx].content, true)}</div>\n`

// ================= 结构化容器的渲染 =================

// 列表 token 切成条目：返回每个条目内部的 token（不含 list_item_open/close）
function parseList(inner) {
  const start = inner.findIndex((t) => t.type === 'bullet_list_open' || t.type === 'ordered_list_open')
  if (start < 0) return null
  const lvl = inner[start].level
  const items = []
  let k = start + 1
  let end = inner.length - 1
  while (k < inner.length) {
    const t = inner[k]
    if (t.type === 'list_item_open' && t.level === lvl + 1) {
      let e = k + 1
      while (e < inner.length && !(inner[e].type === 'list_item_close' && inner[e].level === lvl + 1)) e++
      items.push(inner.slice(k + 1, e))
      k = e + 1
      continue
    }
    if ((t.type === 'bullet_list_close' || t.type === 'ordered_list_close') && t.level === lvl) { end = k; break }
    k++
  }
  return { items, before: inner.slice(0, start), after: inner.slice(end + 1) }
}
// 条目的第一个段落（标题）和其余内容
function firstParagraph(tokens) {
  if (tokens[0]?.type === 'paragraph_open' && tokens[1]?.type === 'inline') return { inline: tokens[1], rest: tokens.slice(3) }
  return { inline: null, rest: tokens }
}

// 标签页（tabs、code-tabs、npm-to 共用）
function tabsHtml(tabs, kind) {
  const act = Math.max(0, tabs.findIndex((t) => t.active))
  const bar = tabs
    .map((t, i) => `<button type="button" class="pl-tab-btn${i === act ? ' active' : ''}" data-i="${i}">${esc(t.label)}</button>`)
    .join('')
  const panels = tabs.map((t, i) => `<div class="pl-tab-panel${i === act ? ' active' : ''}" data-i="${i}">${t.html}</div>`).join('')
  return `<div class="pl-tabs pl-${kind}"><div class="pl-tab-bar">${bar}</div>${panels}</div>`
}
function splitTabs(inner) {
  const tabs = []
  const pre = []
  let cur = null
  for (let i = 0; i < inner.length; i++) {
    const t = inner[i]
    const next = inner[i + 1]
    if (t.type === 'paragraph_open' && next?.type === 'inline' && next.meta?.tabLabel !== undefined) {
      cur = { label: next.meta.tabLabel, active: next.meta.active, tokens: [] }
      tabs.push(cur)
      i += 2 // 跳过 inline 和 paragraph_close
      continue
    }
    ;(cur ? cur.tokens : pre).push(t)
  }
  return { pre, tabs }
}

// npm 命令 → yarn / pnpm / bun
function convertNpm(line, pm) {
  if (pm === 'npm') return line
  const m = /^(\s*)(npm|npx)\s+(.*)$/.exec(line)
  if (!m) return line
  const [, ind, cmd, restRaw] = m
  const rest = restRaw.trim()
  if (cmd === 'npx') return `${ind}${{ yarn: 'yarn dlx', pnpm: 'pnpm dlx', bun: 'bunx' }[pm] ?? 'npx'} ${rest}`
  const im = /^(?:i|install|add)(?:\s+(.*))?$/.exec(rest)
  if (im) {
    let dev = false
    let glob = false
    const pkgs = (im[1] || '').split(/\s+/).filter(Boolean).filter((a) => {
      if (a === '-D' || a === '--save-dev') { dev = true; return false }
      if (a === '-g' || a === '--global') { glob = true; return false }
      return true
    })
    if (!pkgs.length) return `${ind}${{ yarn: 'yarn', pnpm: 'pnpm install', bun: 'bun install' }[pm]}`
    const list = pkgs.join(' ')
    if (pm === 'yarn') return `${ind}yarn ${glob ? 'global ' : ''}add ${list}${dev ? ' -D' : ''}`
    if (pm === 'pnpm') return `${ind}pnpm add ${list}${dev ? ' -D' : ''}${glob ? ' -g' : ''}`
    return `${ind}bun add ${list}${dev ? ' -d' : ''}${glob ? ' -g' : ''}`
  }
  const rm = /^run\s+(.*)$/.exec(rest)
  if (rm) return `${ind}${{ yarn: 'yarn', pnpm: 'pnpm run', bun: 'bun run' }[pm]} ${rm[1]}`
  return `${ind}${pm} ${rest}`
}

// 每个转换函数：(inner tokens, open token, ctx) → HTML 字符串
// ctx: { render(tokens), inline(text), srcLines, counter }
const TRANSFORMS = {
  timeline(inner, open, ctx) {
    const list = parseList(inner)
    if (!list) return null
    const items = list.items.map((tokens) => {
      const { inline, rest } = firstParagraph(tokens)
      const lines = (inline ? inline.content : '').split('\n')
      const a = parseAttrs(lines.slice(1).join(' '))
      const color = safeColor(a.color)
      const cls = ['pl-tl-item']
      if (/^[\w-]+$/.test(String(a.type || ''))) cls.push(`tl-${a.type}`)
      if (['solid', 'dashed', 'dotted'].includes(a.line)) cls.push(`tl-line-${a.line}`)
      return `<div class="${cls.join(' ')}"${color ? ` style="--tl-color:${esc(color)}"` : ''}>`
        + '<span class="pl-tl-dot"></span><div class="pl-tl-body">'
        + (a.time && a.time !== true ? `<div class="pl-tl-time">${esc(a.time)}</div>` : '')
        + `<div class="pl-tl-title">${ctx.inline(lines[0])}</div>${ctx.render(rest)}</div></div>`
    })
    return `<div class="pl-timeline">${items.join('')}</div>`
  },

  collapse(inner, open, ctx) {
    const list = parseList(inner)
    if (!list) return null
    const attrs = parseAttrs(nameOf(open.info, 'collapse'))
    const group = attrs.accordion ? ` name="pl-acc-${++ctx.counter}"` : ''
    const items = list.items.map((tokens) => {
      // 条目形如 `- + 标题` / `- - 标题`：里面套了一层列表，其 markup 的 + 或 - 决定默认展开还是折叠
      const ns = tokens.findIndex((t) => t.type === 'bullet_list_open')
      if (ns < 0) {
        const { inline, rest } = firstParagraph(tokens)
        return `<details class="pl-collapse"${group}><summary>${ctx.inline(inline ? inline.content : '')}</summary>${ctx.render(rest)}</details>`
      }
      const lvl = tokens[ns].level
      let ne = ns + 1
      while (ne < tokens.length && !(tokens[ne].type === 'bullet_list_close' && tokens[ne].level === lvl)) ne++
      const title = tokens.slice(ns, ne).find((t) => t.type === 'inline')
      const expanded = tokens[ns].markup === '+'
      const tl = (title ? title.content : '').split('\n')
      const extra = tl.slice(1).join('\n')
      return `<details class="pl-collapse"${group}${expanded ? ' open' : ''}><summary>${ctx.inline(tl[0])}</summary>`
        + `<div class="pl-collapse-body">${extra ? `<p>${ctx.inline(extra)}</p>` : ''}${ctx.render(tokens.slice(ne + 1))}</div></details>`
    })
    return `<div class="pl-collapse-group">${items.join('')}</div>`
  },

  steps(inner, open, ctx) {
    const list = parseList(inner)
    if (!list) return null
    const items = list.items.map((tokens, i) => {
      const { inline, rest } = firstParagraph(tokens)
      const lines = (inline ? inline.content : '').split('\n')
      const extra = lines.slice(1).join('\n')
      return `<li class="pl-step"><span class="pl-step-num">${i + 1}</span><div class="pl-step-body">`
        + `<div class="pl-step-title">${ctx.inline(lines[0])}</div>${extra ? `<p>${ctx.inline(extra)}</p>` : ''}${ctx.render(rest)}</div></li>`
    })
    return `<ol class="pl-steps">${items.join('')}</ol>`
  },

  'file-tree'(inner, open, ctx) {
    const tpl = document.createElement('template')
    tpl.innerHTML = ctx.render(inner)
    // 后面的 li（更深的层级）先处理，这样外层改写 innerHTML 时带上的是已经处理好的子树
    for (const li of [...tpl.content.querySelectorAll('li')].reverse()) {
      const subList = [...li.children].find((c) => c.tagName === 'UL')
      const clone = li.cloneNode(true)
      clone.querySelectorAll('ul').forEach((u) => u.remove())
      const label = clone.innerHTML.trim().replace(/^<p>|<\/p>$/g, '')
      const m = /^([\s\S]*?)(?:\s{2,}([\s\S]+))?$/.exec(label)
      const name = m[1].trim()
      const comment = m[2] ? m[2].trim() : ''
      const isDir = !!subList || name.replace(/<[^>]+>/g, '').endsWith('/')
      li.innerHTML = `<span class="pl-ft-row${/<strong>/.test(name) ? ' focus' : ''}"><span class="pl-ft-icon ${isDir ? 'dir' : 'file'}"></span>`
        + `<span class="pl-ft-name">${name}</span>${comment ? `<span class="pl-ft-comment">${comment}</span>` : ''}</span>`
        + (subList ? subList.outerHTML : '')
    }
    tpl.content.querySelectorAll('ul').forEach((u) => u.classList.add('pl-ft-list'))
    return `<div class="pl-filetree">${tpl.innerHTML}</div>`
  },

  tabs(inner, open, ctx) {
    const { pre, tabs } = splitTabs(inner)
    if (!tabs.length) return null
    return ctx.render(pre) + tabsHtml(tabs.map((t) => ({ ...t, html: ctx.render(t.tokens) })), 'tabs-box')
  },
  'code-tabs'(inner, open, ctx) {
    const { pre, tabs } = splitTabs(inner)
    if (!tabs.length) return null
    return ctx.render(pre) + tabsHtml(tabs.map((t) => ({ ...t, html: ctx.render(t.tokens) })), 'code-tabs-box')
  },

  'npm-to'(inner, open) {
    const fence = inner.find((t) => t.type === 'fence')
    if (!fence) return null
    const attrs = parseAttrs(nameOf(open.info, 'npm-to'))
    const pms = typeof attrs.tabs === 'string' ? attrs.tabs.split(/,\s*/) : ['npm', 'yarn', 'pnpm', 'bun']
    const lines = fence.content.replace(/\n$/, '').split('\n')
    return tabsHtml(
      pms.map((pm) => ({ label: pm, html: `<pre><code>${esc(lines.map((l) => convertNpm(l, pm)).join('\n'))}</code></pre>` })),
      'code-tabs-box',
    )
  },

  card(inner, open, ctx) {
    const a = parseAttrs(nameOf(open.info, 'card'))
    const title = a.title && a.title !== true ? esc(a.title) : ''
    const head = title || a.icon
      ? `<div class="pl-card-head">${a.icon ? '<span class="pl-card-icon">◆</span>' : ''}`
        + (title ? (a.href && a.href !== true ? `<a href="${esc(a.href)}">${title}</a>` : `<span>${title}</span>`) : '') + '</div>'
      : ''
    return `<div class="pl-card">${head}<div class="pl-card-body">${ctx.render(inner)}</div></div>`
  },
  'card-grid': (inner, open, ctx) => `<div class="pl-card-grid">${ctx.render(inner)}</div>`,
  'card-masonry'(inner, open, ctx) {
    const a = parseAttrs(nameOf(open.info, 'card-masonry'))
    const cols = safeNum(a.cols) || '2'
    const gap = safeNum(a.gap) || '12'
    return `<div class="pl-card-masonry" style="--cols:${cols};--gap:${gap}px">${ctx.render(inner)}</div>`
  },

  field(inner, open, ctx) {
    const a = parseAttrs(nameOf(open.info, 'field'))
    const flag = (k, text) => (a[k] ? `<span class="pl-field-flag ${k}">${text}</span>` : '')
    return '<div class="pl-field"><div class="pl-field-head">'
      + `<code class="pl-field-name">${esc(a.name && a.name !== true ? a.name : '')}</code>`
      + (a.type && a.type !== true ? `<span class="pl-field-type">${esc(a.type)}</span>` : '')
      + flag('required', 'required') + flag('optional', 'optional') + flag('deprecated', 'deprecated')
      + (a.default && a.default !== true ? `<span class="pl-field-default">默认 <code>${esc(a.default)}</code></span>` : '')
      + `</div><div class="pl-field-body">${ctx.render(inner)}</div></div>`
  },
  'field-group': (inner, open, ctx) => `<div class="pl-field-group">${ctx.render(inner)}</div>`,

  chat(inner, open, ctx) {
    // 聊天的语法不是 Markdown 结构，直接按原文逐行解析：{:日期}、{用户}、{.}（自己）
    const lines = ctx.srcLines.slice(open.map[0] + 1, open.map[1])
    const msgs = []
    let date = ''
    let msg = null
    for (const raw of lines) {
      const s = raw.trim()
      if (s.startsWith('{:') && s.endsWith('}')) { date = s.slice(2, -1).trim(); continue }
      if (s.startsWith('{') && s.endsWith('}')) {
        const user = s.slice(1, -1).trim()
        msg = { self: user === '.', user, date, content: [] }
        msgs.push(msg)
        continue
      }
      if (msg) msg.content.push(raw)
    }
    let cur = ''
    const body = msgs.map((m) => {
      let h = ''
      if (m.date !== cur) { cur = m.date; if (cur) h += `<div class="pl-chat-date"><span>${esc(cur)}</span></div>` }
      h += `<div class="pl-chat-msg${m.self ? ' self' : ''}"><div class="pl-chat-bubble">${m.self ? '' : `<div class="pl-chat-user">${esc(m.user)}</div>`}${md.render(m.content.join('\n').trim(), {})}</div></div>`
      return h
    }).join('')
    return `<div class="pl-chat"><div class="pl-chat-head">Chat</div><div class="pl-chat-body">${body}</div></div>`
  },

  'demo-wrapper'(inner, open, ctx) {
    const a = parseAttrs(nameOf(open.info, 'demo-wrapper'))
    const title = a.title && a.title !== true ? a.title : ''
    const h = safeNum(a.height)
    return '<div class="pl-demo"><div class="pl-demo-head"><span class="pl-demo-dots"><i></i><i></i><i></i></span>'
      + `${title ? `<span class="pl-demo-title">${esc(title)}</span>` : ''}</div>`
      + `<div class="pl-demo-body"${h ? ` style="min-height:${h}px"` : ''}>${ctx.render(inner)}</div></div>`
  },

  flex(inner, open, ctx) {
    const a = parseAttrs(nameOf(open.info, 'flex'))
    const st = ['display:flex', 'margin:16px 0']
    const align = a.start ? 'flex-start' : a.end ? 'flex-end' : a.center ? 'center' : ''
    const justify = a.between ? 'space-between' : a.around ? 'space-around' : a.center ? 'center' : ''
    if (align) st.push(`align-items:${align}`)
    if (justify) st.push(`justify-content:${justify}`)
    if (a.column) st.push('flex-direction:column')
    if (a.wrap) st.push('flex-wrap:wrap')
    st.push(`gap:${safeNum(a.gap) || '16'}px`)
    return `<div style="${st.join(';')}">${ctx.render(inner)}</div>`
  },

  table(inner, open, ctx) {
    const a = parseAttrs(nameOf(open.info, 'table'))
    return `<div class="pl-table">${a.title && a.title !== true ? `<div class="pl-table-title">${esc(a.title)}</div>` : ''}<div class="pl-table-scroll">${ctx.render(inner)}</div></div>`
  },

  'code-tree': (inner, open, ctx) =>
    `<div class="plume-block"><span class="plume-tag">code-tree</span>${ctx.render(inner)}</div>`,
}

// 嵌入语法：@[bilibili](BV…)、@[pdf](…)、<!-- @include: … -->。预览里不加载内容，只显示一个占位
const EMBED = /^@\[([\w-]+)([^\]]*)\]\(([^)]*)\)$/
const INCLUDE = /^<!--\s*@include:\s*(.+?)\s*-->$/
function embedHtml(content) {
  const text = content.trim()
  let m = EMBED.exec(text)
  if (m) return `<div class="pl-embed"><span class="pl-embed-type">${esc(m[1])}${m[2].trim() ? ' ' + esc(m[2].trim()) : ''}</span><span class="pl-embed-src">${esc(m[3])}</span></div>\n`
  m = INCLUDE.exec(text)
  if (m) return `<div class="pl-embed"><span class="pl-embed-type">include</span><span class="pl-embed-src">${esc(m[1])}</span></div>\n`
  return null
}

// 最后一步：把结构化容器改写成 HTML。从后往前处理，所以嵌套的容器（card-grid 里的 card 等）先被改写。
md.core.ruler.push('plume-structured', (state) => {
  const toks = state.tokens
  const srcLines = state.src.split('\n')
  const ctx = {
    srcLines,
    counter: 0,
    render: (tokens) => md.renderer.render(tokens, md.options, state.env),
    inline: (text) => md.renderInline(text, state.env),
  }
  for (let i = toks.length - 1; i >= 0; i--) {
    const t = toks[i]
    if (t.type === 'paragraph_open' && toks[i + 1]?.type === 'inline') {
      const html = embedHtml(toks[i + 1].content)
      if (html) {
        const out = new state.Token('html_block', '', 0)
        out.content = html
        toks.splice(i, 3, out)
      }
      continue
    }
    const m = /^container_(.+)_open$/.exec(t.type)
    const fn = m && TRANSFORMS[m[1]]
    if (!fn) continue
    let j = i + 1
    while (j < toks.length && !(toks[j].type === `container_${m[1]}_close` && toks[j].level === t.level)) j++
    if (j >= toks.length) continue
    const inner = toks.slice(i + 1, j)
    let html = null
    try { html = fn(inner, t, ctx) } catch (e) { console.warn('[preview]', m[1], e) }
    if (html == null) html = `<div class="plume-block"><span class="plume-tag">${esc(m[1])}</span>${ctx.render(inner)}</div>`
    const out = new state.Token('html_block', '', 0)
    out.content = html + '\n'
    toks.splice(i, j - i + 1, out)
  }
})

// ---------- frontmatter ----------
export function stripFrontmatter(src) {
  const m = /^---\n[\s\S]*?\n---\n?/.exec(src)
  return m ? src.slice(m[0].length) : src
}

// 自定义 Vue 组件：html:false 时 <Name …> 会被转义成文本，这里改成标签样式。
// 只处理代码之外的内容：代码块和行内代码里的 List<VoxelShape> 之类（Java 泛型）要原样保留。
const COMPONENT = /&lt;([A-Z][A-Za-z0-9]*)((?:\s(?:&quot;|&amp;|&#39;|[^&])*?)?)(\/?)&gt;/g
function chipComponents(html) {
  return html
    .split(/(<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>)/)
    .map((part, i) => (i % 2 === 1 ? part : part.replace(COMPONENT, (_, name, rest, slash) =>
      `<code class="vue-component" title="Vue 组件，预览中不执行">&lt;${name}${rest.replace(/&quot;/g, '"')}${slash}&gt;</code>`)))
    .join('')
}

export function renderMarkdown(src) {
  const html = chipComponents(md.render(stripFrontmatter(src)))
  return DOMPurify.sanitize(html, { ADD_ATTR: ['title', 'open', 'name'] })
}
