import MarkdownIt from 'markdown-it'
import container from 'markdown-it-container'
import mark from 'markdown-it-mark'
import sub from 'markdown-it-sub'
import sup from 'markdown-it-sup'
import footnote from 'markdown-it-footnote'
import taskLists from 'markdown-it-task-lists'
import DOMPurify from 'dompurify'

// 预览：用 markdown-it 近似 plume（md-power）的语法。只求“看起来差不多”，真实效果以部署后的页面为准。
const md = new MarkdownIt({ html: false, linkify: true, breaks: false })
md.use(mark).use(sub).use(sup).use(footnote).use(taskLists, { enabled: false })

const esc = md.utils.escapeHtml
const nameOf = (info, name) => info.trim().slice(name.length).trim()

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

// ---------- 其它容器：画成带名字的虚线框 ----------
const BLOCKS = [
  'file-tree', 'timeline', 'demo-wrapper', 'collapse', 'steps',
  'card', 'card-grid', 'card-masonry', 'flex', 'field', 'field-group',
  'chat', 'table', 'npm-to', 'code-tree',
]
for (const name of BLOCKS) {
  md.use(container, name, {
    render(tokens, idx) {
      const t = tokens[idx]
      if (t.nesting !== 1) return '</div>\n'
      const extra = nameOf(t.info, name)
      const title = /title="([^"]*)"/.exec(extra)?.[1]
      return `<div class="plume-block plume-${name}"><span class="plume-tag">${name}${title ? ' · ' + esc(title) : ''}</span>\n`
    },
  })
}

// ---------- tabs / code-tabs：容器 + @tab 标签 ----------
for (const name of ['tabs', 'code-tabs']) {
  md.use(container, name, {
    validate: (params) => new RegExp(`^${name}(#\\S+)?$`).test(params.trim()),
    render: (tokens, idx) =>
      tokens[idx].nesting === 1 ? `<div class="plume-block plume-tabs"><span class="plume-tag">${name}</span>\n` : '</div>\n',
  })
}

// @tab / @tab:active 段落 → 标签小标题（用 token.meta 传递）
md.core.ruler.after('inline', 'plume-tab-marker', (state) => {
  for (const tok of state.tokens) {
    if (tok.type !== 'inline') continue
    const m = /^@tab(:active)?\s*(.*)$/.exec(tok.content)
    if (m) tok.meta = { tabLabel: m[2] || '标签', active: !!m[1] }
  }
})
const defaultParagraphOpen = md.renderer.rules.paragraph_open
  || ((tokens, idx, opts, env, self) => self.renderToken(tokens, idx, opts))
const defaultParagraphClose = md.renderer.rules.paragraph_close
  || ((tokens, idx, opts, env, self) => self.renderToken(tokens, idx, opts))
md.renderer.rules.paragraph_open = (tokens, idx, opts, env, self) => {
  const inline = tokens[idx + 1]
  if (inline && inline.meta && inline.meta.tabLabel !== undefined) {
    inline.children = []
    inline.content = ''
    const cls = inline.meta.active ? 'tab-label tab-label-active' : 'tab-label'
    return `<div class="${cls}">${esc(inline.meta.tabLabel)}</div>`
  }
  return defaultParagraphOpen(tokens, idx, opts, env, self)
}
md.renderer.rules.paragraph_close = (tokens, idx, opts, env, self) => {
  const inline = tokens[idx - 1]
  if (inline && inline.meta && inline.meta.tabLabel !== undefined) return ''
  return defaultParagraphClose(tokens, idx, opts, env, self)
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

// ---------- !!隐秘文本!! ----------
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
  return DOMPurify.sanitize(html, { ADD_ATTR: ['title'] })
}
