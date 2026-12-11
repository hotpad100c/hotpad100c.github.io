import { EditorState, EditorSelection } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab, undo, redo } from '@codemirror/commands'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { syntaxHighlighting } from '@codemirror/language'
import { blogHighlight, plumeDecorations } from './live.js'
import { SYNTAX, COMPONENTS, CARET } from './syntax.js'
import { renderMarkdown } from './render.js'
import * as gh from './github.js'
import './style.css'

const $ = (id) => document.getElementById(id)
const AUTOSAVE_KEY = 'plume-editor-autosave-v1' // { doc, savedAt, gh }
const BACKUP_KEY = 'plume-editor-backup-v1'     // 被导入/打开/新建替换掉的内容
const TOKEN_KEY = 'plume-editor-token'
const SITE_KEY = 'plume-site-url'
// 本地日期（不是 UTC）：博客文章的 date 写成 2026-12-11 这样
const todayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const frontmatterTemplate = (title = '新文章') => `---\ntitle: ${title}\ndate: ${todayStr()}\npermalink: /posts/NewPost/\ntags: []\n---\n\n`
const DEFAULT_DOC = `${frontmatterTemplate()}# 标题\n\n::: tip 提示\n这是一个 plume 提示块。\n:::\n`

let currentGh = null // { path, sha, repo, branch }

// ---------- 本机存储（iOS 无痕模式或存储不足时可能抛错，全部兜底） ----------
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false } },
  raw(key) { try { return localStorage.getItem(key) } catch { return null } },
  setRaw(key, v) { try { localStorage.setItem(key, v); return true } catch { return false } },
}
const hhmm = (t) => new Date(t).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })

// ---------- 小工具 ----------
function toast(msg) {
  const t = $('toast')
  t.textContent = msg
  t.hidden = false
  clearTimeout(toast.timer)
  toast.timer = setTimeout(() => (t.hidden = true), 2600)
}
const setSaveStatus = (msg, warn = false) => {
  const el = $('save-status')
  el.textContent = msg
  el.classList.toggle('warn', warn)
}

// ---------- 编辑操作 ----------
// 给选中的文字加上 / 去掉一对标记（Discord 那样：选中文字按 Ctrl/⌘+B 就变粗体，再按一次取消）
function toggleWrap(v, mark) {
  const { state } = v
  const len = mark.length
  v.dispatch(state.changeByRange((range) => {
    const text = state.sliceDoc(range.from, range.to)
    const before = state.sliceDoc(Math.max(0, range.from - len), range.from)
    const after = state.sliceDoc(range.to, range.to + len)
    // `*` 和 `**` 容易混：选中的字外面是 ** 时，不能把它当成一对 *
    const partOfDouble = mark === '*' && (state.sliceDoc(Math.max(0, range.from - len - 1), range.from - len) === '*' || state.sliceDoc(range.to + len, range.to + len + 1) === '*')
    if (before === mark && after === mark && !partOfDouble) {
      return { changes: [{ from: range.from - len, to: range.from }, { from: range.to, to: range.to + len }], range: EditorSelection.range(range.from - len, range.to - len) }
    }
    if (!partOfDouble && text.length >= 2 * len && text.startsWith(mark) && text.endsWith(mark)) {
      return { changes: { from: range.from, to: range.to, insert: text.slice(len, -len) }, range: EditorSelection.range(range.from, range.to - 2 * len) }
    }
    if (range.empty) {
      return { changes: { from: range.from, insert: mark + mark }, range: EditorSelection.cursor(range.from + len) }
    }
    return { changes: [{ from: range.from, insert: mark }, { from: range.to, insert: mark }], range: EditorSelection.range(range.from + len, range.to + len) }
  }))
  v.focus()
}

// 插入模板。「‸」是光标位置；选中了文字时，选中的文字放到「‸」处。block 的模板前后自动另起一行。
function insertTemplate(v, text, block = false) {
  const sel = v.state.selection.main
  const selected = v.state.sliceDoc(sel.from, sel.to)
  let body = text
  const ci = body.indexOf(CARET)
  let caret = body.length
  if (ci >= 0) {
    body = selected ? body.replace(CARET, selected) : body.replace(CARET, '')
    caret = ci + (selected ? selected.length : 0)
  }
  let prefix = ''
  let suffix = ''
  if (block) {
    const line = v.state.doc.lineAt(sel.from)
    if (v.state.sliceDoc(line.from, sel.from).trim() !== '') prefix = '\n'
    if (v.state.sliceDoc(sel.to, v.state.doc.lineAt(sel.to).to).trim() !== '') suffix = '\n'
  }
  v.dispatch({
    changes: { from: sel.from, to: sel.to, insert: prefix + body + suffix },
    selection: { anchor: sel.from + prefix.length + caret },
    scrollIntoView: true,
  })
  v.focus()
}

// 文章头：没有 frontmatter 就在最上面插入模板（含今天日期）；已经有，就把 date 改成今天
function frontmatterAction() {
  const doc = view.state.doc.toString()
  const today = todayStr()
  const fm = /^---\n([\s\S]*?)\n---(\n|$)/.exec(doc)
  if (fm) {
    const body = fm[1]
    const has = /^date:.*$/m.test(body)
    const next = has ? body.replace(/^date:.*$/m, `date: ${today}`) : `${body}\ndate: ${today}`
    view.dispatch({ changes: { from: 4, to: 4 + body.length, insert: next } })
    toast(`已把 date 设为 ${today}`)
    return
  }
  const h1 = /^#\s+(.+)$/m.exec(doc)
  const title = h1 ? h1[1].trim() : '新文章'
  const tpl = frontmatterTemplate(title)
  const at = tpl.indexOf('NewPost')
  const titleAt = tpl.indexOf(title)
  // 有 H1 时选中 permalink 里的 NewPost（标题已经有了），否则选中标题
  const selFrom = h1 ? at : titleAt
  const selTo = h1 ? at + 'NewPost'.length : titleAt + title.length
  view.dispatch({ changes: { from: 0, insert: tpl }, selection: EditorSelection.range(selFrom, selTo), scrollIntoView: true })
  view.focus()
  toast(`已插入文章头（date: ${today}）`)
}

const CONFIG_HINT = 'docs/.vuepress/config.ts 的 markdown 选项'
function runSyntaxItem(item) {
  if (item.action === 'frontmatter') return frontmatterAction()
  if (item.action === 'today') { insertTemplate(view, todayStr()); return toast(`已插入 ${todayStr()}`) }
  insertTemplate(view, item.text, !!item.block)
  if (item.needs) toast(`这个语法在本博客还没开启：需要在 ${CONFIG_HINT} 里加上 ${item.needs}: true`)
}

// ---------- 工具栏 ----------
const GROUPS = [...SYNTAX, COMPONENTS]
function buildToolbar() {
  const bar = $('toolbar')
  const noFocusSteal = (el) => el.addEventListener('pointerdown', (e) => e.preventDefault()) // 点击不抢焦点，键盘不收起
  const add = (label, onClick, title) => {
    const b = document.createElement('button')
    b.className = 'chip'
    b.textContent = label
    if (title) b.title = title
    noFocusSteal(b)
    b.addEventListener('click', onClick)
    bar.appendChild(b)
    return b
  }

  // 「语法」下拉栏：列出 plume 提供的全部扩展。<select> 要拿到焦点才能弹出选项，所以不拦截 pointerdown
  const select = document.createElement('select')
  select.className = 'chip chip-select'
  select.setAttribute('aria-label', '插入 plume 语法')
  select.innerHTML = '<option value="" selected>语法 ▾</option>'
  GROUPS.forEach((g, gi) => {
    const og = document.createElement('optgroup')
    og.label = g.group
    g.items.forEach((item, ii) => {
      const o = document.createElement('option')
      o.value = `${gi}:${ii}`
      o.textContent = item.name + (item.needs ? '（需开启）' : '')
      og.appendChild(o)
    })
    select.appendChild(og)
  })
  select.addEventListener('change', () => {
    const [gi, ii] = select.value.split(':').map(Number)
    select.value = ''
    if (Number.isNaN(gi)) return
    runSyntaxItem(GROUPS[gi].items[ii])
  })
  bar.appendChild(select)

  add('文章头', frontmatterAction, '插入博客文章的 frontmatter 模板（含今天日期）；已有则把 date 改成今天')
  add('粗体', () => toggleWrap(view, '**'), '粗体 Ctrl/⌘+B')
  add('斜体', () => toggleWrap(view, '*'), '斜体 Ctrl/⌘+I')
  add('删除线', () => toggleWrap(view, '~~'))
  add('高亮', () => toggleWrap(view, '=='))
  add('行内码', () => toggleWrap(view, '`'))
  add('标题', () => {
    const line = view.state.doc.lineAt(view.state.selection.main.head)
    const m = /^(#{1,5}) /.exec(line.text)
    if (m) view.dispatch({ changes: { from: line.from, to: line.from + m[0].length, insert: m[1] + '# ' } })
    else view.dispatch({ changes: { from: line.from, insert: '## ' } })
    view.focus()
  }, '给当前行加 ##；再点一次升一级标题')
  add('链接', () => insertTemplate(view, '[‸文字](https://)'))
  add('图片', () => insertTemplate(view, '![‸说明](/images/xxx.png)'))
  add('提示', () => insertTemplate(view, '::: tip 标题\n‸内容\n:::', true))
  add('标签页', () => insertTemplate(view, SYNTAX[2].items[0].text, true))
  add('代码块', () => insertTemplate(view, '```‸\n\n```', true))
  add('撤销', () => undo(view))
  add('重做', () => redo(view))
}

// ---------- 自动保存 ----------
let saveTimer = null
function writeAutosave() {
  clearTimeout(saveTimer); saveTimer = null
  const payload = { doc: view.state.doc.toString(), savedAt: Date.now(), gh: currentGh }
  if (store.set(AUTOSAVE_KEY, payload)) setSaveStatus(`已保存 ${hhmm(payload.savedAt)}`)
  else setSaveStatus('⚠ 本机无法保存，关闭页面会丢失修改', true)
}
function scheduleAutosave() {
  setSaveStatus('保存中…')
  clearTimeout(saveTimer)
  saveTimer = setTimeout(writeAutosave, 400)
}
function flushAutosave() { if (saveTimer) writeAutosave() }
window.addEventListener('pagehide', flushAutosave)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushAutosave() })

// 替换整篇内容前先备份旧内容
function replaceDocument(text, ghInfo = null) {
  const old = view.state.doc.toString()
  if (old.trim() && old !== text) store.set(BACKUP_KEY, { doc: old, savedAt: Date.now() })
  view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text }, selection: { anchor: text.length } })
  currentGh = ghInfo
  writeAutosave()
}

// ---------- 编辑器 ----------
const view = new EditorView({
  parent: $('editor'),
  state: EditorState.create({
    doc: DEFAULT_DOC,
    extensions: [
      lineNumbers(),
      highlightActiveLine(),
      history(),
      keymap.of([
        { key: 'Mod-b', run: (v) => (toggleWrap(v, '**'), true) },
        { key: 'Mod-i', run: (v) => (toggleWrap(v, '*'), true) },
        { key: 'Mod-Shift-x', run: (v) => (toggleWrap(v, '~~'), true) },
        { key: 'Mod-Shift-h', run: (v) => (toggleWrap(v, '=='), true) },
        { key: 'Mod-e', run: (v) => (toggleWrap(v, '`'), true) },
        ...defaultKeymap, ...historyKeymap, indentWithTab,
      ]),
      markdown({ base: markdownLanguage }), // GFM：删除线、表格、任务列表
      syntaxHighlighting(blogHighlight),
      plumeDecorations,
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ autocapitalize: 'sentences', autocorrect: 'on', spellcheck: 'false' }),
      EditorView.updateListener.of((u) => {
        if (u.docChanged) { schedulePreview(); scheduleAutosave() }
      }),
    ],
  }),
})

let previewTimer = null
function schedulePreview() {
  clearTimeout(previewTimer)
  previewTimer = setTimeout(renderPreview, 150)
}
function renderPreview() {
  const el = $('preview')
  // 重新渲染会重置交互状态：记下当前激活的标签页和折叠面板，渲染后按顺序还原
  const tabs = [...el.querySelectorAll('.pl-tabs')].map((t) => t.querySelector('.pl-tab-btn.active')?.dataset.i)
  const opens = [...el.querySelectorAll('details')].map((d) => d.open)
  el.innerHTML = renderMarkdown(view.state.doc.toString())
  el.querySelectorAll('.pl-tabs').forEach((t, n) => {
    if (tabs[n] !== undefined) activateTab(t, tabs[n])
  })
  const ds = el.querySelectorAll('details')
  if (ds.length === opens.length) ds.forEach((d, n) => { d.open = opens[n] })
}
function activateTab(box, i) {
  for (const sel of ['.pl-tab-btn', '.pl-tab-panel']) {
    for (const n of box.querySelectorAll(sel)) {
      if (n.closest('.pl-tabs') === box) n.classList.toggle('active', n.dataset.i === String(i))
    }
  }
}
$('preview').addEventListener('click', (e) => {
  const btn = e.target.closest('.pl-tab-btn')
  if (btn) activateTab(btn.closest('.pl-tabs'), btn.dataset.i)
})

// ---------- 视图：编辑 / 分栏 / 预览 ----------
// 手机：编辑、预览二选一。桌面：编辑（隐藏预览）、分栏、预览（放大预览，隐藏编辑区）。
const VIEW_KEY = 'plume-editor-view'
const wide = window.matchMedia('(min-width: 900px)')
let viewMode = store.raw(VIEW_KEY) || (wide.matches ? 'split' : 'edit')
function setViewMode(mode, remember = true) {
  if (!['edit', 'split', 'preview'].includes(mode)) mode = 'edit'
  if (!wide.matches && mode === 'split') mode = 'edit' // 手机没有分栏
  viewMode = mode
  document.body.dataset.view = mode
  for (const m of ['edit', 'split', 'preview']) $(`view-${m}`).classList.toggle('active', m === mode)
  $('pane-edit').classList.toggle('active', mode !== 'preview')
  $('pane-preview').classList.toggle('active', mode === 'preview')
  if (mode !== 'edit') renderPreview()
  if (remember) store.setRaw(VIEW_KEY, mode)
}
for (const m of ['edit', 'split', 'preview']) $(`view-${m}`).onclick = () => setViewMode(m)
wide.addEventListener('change', () => setViewMode(viewMode, false))

// ---------- 抽屉与导入导出 ----------
const drawer = $('drawer')
$('menu-btn').onclick = () => drawer.classList.remove('hidden')
$('drawer-close').onclick = () => drawer.classList.add('hidden')

$('import-file').onchange = async (e) => {
  const f = e.target.files[0]
  if (!f) return
  replaceDocument(await f.text())
  toast(`已导入 ${f.name}（原内容已备份）`)
  drawer.classList.add('hidden')
}

const exportPanel = $('export-panel')
$('export-btn').onclick = () => {
  $('export-text').value = view.state.doc.toString()
  exportPanel.classList.remove('hidden')
  drawer.classList.add('hidden')
}
$('export-close').onclick = () => exportPanel.classList.add('hidden')
$('copy-btn').onclick = async () => {
  const ta = $('export-text')
  ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length)
  try {
    await navigator.clipboard.writeText(ta.value)
    toast('已复制到剪贴板')
  } catch {
    toast('复制被阻止，请长按文本框手动复制')
  }
}

// 两次点击确认，代替 confirm()（沙箱中会被阻止）
function twoTap(btn, label, action) {
  let armed = null
  btn.onclick = () => {
    if (!armed) {
      btn.textContent = '再点一次确认'
      armed = setTimeout(() => { armed = null; btn.textContent = label }, 3000)
      return
    }
    clearTimeout(armed); armed = null
    btn.textContent = label
    action()
  }
}
twoTap($('new-btn'), '新建空白文章', () => {
  replaceDocument(DEFAULT_DOC)
  toast('已新建（原内容已备份）')
  drawer.classList.add('hidden')
})

$('backup-btn').onclick = () => {
  const b = store.get(BACKUP_KEY)
  if (!b || !b.doc) return toast('没有可恢复的备份')
  replaceDocument(b.doc, currentGh)
  toast(`已恢复 ${hhmm(b.savedAt)} 被替换的内容`)
  drawer.classList.add('hidden')
}

// ---------- GitHub ----------
const ghCfg = () => ({ repo: $('gh-repo').value.trim(), branch: $('gh-branch').value.trim() || 'main', token: $('gh-token').value.trim() })
const ghStatus = (msg) => ($('gh-status').textContent = msg)
try { $('gh-token').value = sessionStorage.getItem(TOKEN_KEY) || '' } catch { /* 存储不可用 */ }
$('gh-token').onchange = () => { try { sessionStorage.setItem(TOKEN_KEY, $('gh-token').value.trim()) } catch { /* 忽略 */ } }

$('gh-list-btn').onclick = async () => {
  try {
    const files = await gh.listPosts(ghCfg())
    $('gh-files').innerHTML = '<option value="">— 选择文章 —</option>' + files.map((f) => `<option value="${f.path}">${f.name}</option>`).join('')
    ghStatus(`找到 ${files.length} 篇文章`)
  } catch (e) { ghStatus(e.message) }
}
$('gh-open-btn').onclick = async () => {
  const path = $('gh-files').value
  if (!path) return ghStatus('请先选择文章')
  const cfg = ghCfg()
  try {
    const { text, sha } = await gh.readFile({ ...cfg, path })
    replaceDocument(text, { path, sha, repo: cfg.repo, branch: cfg.branch })
    ghStatus(`已打开 ${path}（原内容已备份）`)
    drawer.classList.add('hidden')
  } catch (e) { ghStatus(e.message) }
}
$('gh-save-btn').onclick = async () => {
  if (!currentGh) return ghStatus('请先从仓库打开一篇文章')
  const cfg = ghCfg()
  if (!cfg.token) return ghStatus('请填写 Token')
  try {
    const sha = await gh.writeFile({
      ...cfg,
      path: currentGh.path,
      text: view.state.doc.toString(),
      sha: currentGh.sha,
      message: `docs: 更新 ${currentGh.path.split('/').pop()}`,
    })
    currentGh = { ...currentGh, sha, repo: cfg.repo, branch: cfg.branch }
    writeAutosave()
    ghStatus('已提交')
  } catch (e) { ghStatus(e.message) }
}

// ---------- 真实页面链接 ----------
const siteUrl = $('site-url')
siteUrl.value = store.raw(SITE_KEY) || (location.protocol.startsWith('http') && !/claude\.ai|claudeusercontent/.test(location.hostname) ? location.origin : '')
// 文章在博客里的地址由 frontmatter 的 permalink 决定（不是文件名）
const permalinkOf = (doc) => {
  const fm = /^---\n([\s\S]*?)\n---/.exec(doc)
  const m = fm && /^permalink:\s*(\S+)\s*$/m.exec(fm[1])
  return m ? m[1].replace(/^['"]|['"]$/g, '') : null
}
const refreshSiteLink = () => {
  store.setRaw(SITE_KEY, siteUrl.value.trim())
  const a = $('site-link')
  const link = permalinkOf(view.state.doc.toString())
  const base = siteUrl.value.trim().replace(/\/$/, '')
  a.hidden = !(base && link)
  if (!a.hidden) a.href = base + link
}
siteUrl.onchange = refreshSiteLink
$('menu-btn').addEventListener('click', refreshSiteLink)

// ---------- 能力检测：沙箱中无法访问 GitHub 时隐藏相关区域 ----------
async function detectGithub() {
  try {
    await fetch('https://api.github.com/zen', { cache: 'no-store' })
  } catch {
    $('gh-blocked').classList.remove('hidden')
    for (const id of ['gh-repo', 'gh-branch', 'gh-token', 'gh-list-btn', 'gh-files', 'gh-open-btn', 'gh-save-btn']) {
      const el = $(id); if (el) el.disabled = true
    }
  }
}

// ---------- 启动：恢复上次的编辑 ----------
function restoreAutosave() {
  const saved = store.get(AUTOSAVE_KEY)
  if (!saved || typeof saved.doc !== 'string') return setSaveStatus('')
  view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: saved.doc }, selection: { anchor: saved.doc.length } })
  currentGh = saved.gh || null
  if (currentGh) {
    $('gh-repo').value = currentGh.repo
    $('gh-branch').value = currentGh.branch
    ghStatus(`已恢复：${currentGh.path}`)
  }
  setSaveStatus(`已恢复 ${hhmm(saved.savedAt)}`)
  toast('已恢复上次的编辑')
  renderPreview()
}

detectGithub()
buildToolbar()
restoreAutosave()
view.dispatch({ selection: { anchor: view.state.doc.length } })
setViewMode(viewMode, false)
renderPreview()

// iOS：键盘弹出时，让底部工具栏贴在可视视口（键盘上方）
function trackKeyboard() {
  const vv = window.visualViewport
  if (!vv) return
  const update = () => {
    const offset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
    document.documentElement.style.setProperty('--kb-offset', offset + 'px')
  }
  vv.addEventListener('resize', update)
  vv.addEventListener('scroll', update)
  update()
}
trackKeyboard()
