import MarkdownIt from 'markdown-it'
import container from 'markdown-it-container'
import DOMPurify from 'dompurify'

const md = new MarkdownIt({ html: false, linkify: true, breaks: false })

// plume 的提示块：::: tip/info/warning/danger/note/caution [标题]
const CALLOUTS = ['tip', 'info', 'warning', 'danger', 'note', 'caution', 'important']
for (const name of CALLOUTS) {
  md.use(container, name, {
    render(tokens, idx) {
      const t = tokens[idx]
      if (t.nesting === 1) {
        const title = t.info.trim().slice(name.length).trim() || name.toUpperCase()
        return `<div class="callout callout-${name}"><p class="callout-title">${md.utils.escapeHtml(title)}</p>\n`
      }
      return '</div>\n'
    },
  })
}

// 其它 plume 容器：file-tree、timeline、demo-wrapper、details 等，统一渲染成带标签的块
for (const name of ['file-tree', 'timeline', 'demo-wrapper', 'details', 'collapse', 'steps']) {
  md.use(container, name, {
    render(tokens, idx) {
      const t = tokens[idx]
      if (t.nesting === 1) return `<div class="plume-block plume-${name}"><span class="plume-tag">${name}</span>\n`
      return '</div>\n'
    },
  })
}

// tabs：::: tabs#id，内部用 @tab / @tab:active 分隔
md.use(container, 'tabs', {
  validate: (params) => /^tabs(#\S+)?$/.test(params.trim()),
  render(tokens, idx) {
    return tokens[idx].nesting === 1 ? '<div class="plume-block plume-tabs"><span class="plume-tag">tabs</span>\n' : '</div>\n'
  },
})

// @tab / @tab:active 段落 → 标签小标题（用 token.meta 传递，不靠字符串标记）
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
    return `<div class="${cls}">${md.utils.escapeHtml(inline.meta.tabLabel)}</div>`
  }
  return defaultParagraphOpen(tokens, idx, opts, env, self)
}
md.renderer.rules.paragraph_close = (tokens, idx, opts, env, self) => {
  const inline = tokens[idx - 1]
  if (inline && inline.meta && inline.meta.tabLabel !== undefined) return ''
  return defaultParagraphClose(tokens, idx, opts, env, self)
}

// 去掉 frontmatter
export function stripFrontmatter(src) {
  const m = /^---\n[\s\S]*?\n---\n?/.exec(src)
  return m ? src.slice(m[0].length) : src
}

// 自定义 Vue 组件：<Name ...> 在 html:false 时会被转义成文本，这里替换成标签样式
export function renderMarkdown(src) {
  let html = md.render(stripFrontmatter(src))
  html = html.replace(/&lt;([A-Z][A-Za-z0-9]*)([^&]*?)(\/?)&gt;/g, (_, name, rest, slash) =>
    `<code class="vue-component" title="自定义组件，预览中不执行">&lt;${name}${rest.replace(/&quot;/g, '"')}${slash}&gt;</code>`)
  return DOMPurify.sanitize(html, { ADD_ATTR: ['title'] })
}
