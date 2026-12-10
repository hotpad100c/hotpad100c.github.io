import { EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab, undo } from '@codemirror/commands'
import { markdown } from '@codemirror/lang-markdown'
import { syntaxHighlighting, HighlightStyle } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'
import { renderMarkdown } from './render.js'
import * as gh from './github.js'
import './style.css'

const $ = (id) => document.getElementById(id)
const AUTOSAVE_KEY = 'plume-editor-autosave-v1' // { doc, savedAt, gh }
const BACKUP_KEY = 'plume-editor-backup-v1'     // 被导入/打开/新建替换掉的内容
const TOKEN_KEY = 'plume-editor-token'
const SITE_KEY = 'plume-site-url'
const DEFAULT_DOC = `---\ntitle: 新文章\ndate: ${new Date().toISOString().slice(0, 10)}\n---\n\n# 标题\n\n::: tip 提示\n这是一个 plume 提示块。\n:::\n`

let currentGh = null // { path, sha, repo, branch }

// 编辑器的语法高亮：用博客的配色变量，深浅色自动跟随
const blogHighlight = HighlightStyle.define([
  { tag: t.heading, color: 'var(--brand-1)', fontWeight: '700' },
  { tag: t.strong, fontWeight: '700', color: 'var(--text-1)' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: [t.link, t.url], color: 'var(--brand-2)' },
  { tag: t.monospace, color: 'var(--brand-2)' },
  { tag: t.quote, color: 'var(--text-2)' },
  { tag: [t.processingInstruction, t.contentSeparator, t.meta], color: 'var(--text-3)' },
  { tag: t.list, color: 'var(--brand-3)' },
  { tag: [t.keyword, t.tagName], color: 'var(--brand-1)' },
  { tag: [t.string, t.attributeValue], color: 'var(--tip)' },
  { tag: t.comment, color: 'var(--text-3)', fontStyle: 'italic' },
])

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

const SNIPPETS = [
  ['提示', '\n::: tip 标题\n内容\n:::\n'],
  ['警告', '\n::: warning 标题\n内容\n:::\n'],
  ['标签页', '\n::: tabs#id\n\n@tab:active 第一个\n\n内容\n\n@tab 第二个\n\n内容\n\n:::\n'],
  ['文件树', '\n::: file-tree\n```\n- docs/\n  - posts/\n```\n:::\n'],
  ['时间线', '\n::: timeline\n- 2026-01 事件\n:::\n'],
  ['代码块', '\n```js\n\n```\n'],
  ['粗体', '**文字**'],
  ['链接', '[文字](https://)'],
  ['图片', '![说明](/images/xxx.png)'],
  ['组件', '\n<VoxelShape />\n'],
]

function insert(text) {
  const { from, to } = view.state.selection.main
  view.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + text.length }, scrollIntoView: true })
  view.focus()
}

function buildToolbar() {
  const bar = $('toolbar')
  const add = (label, onClick) => {
    const b = document.createElement('button')
    b.className = 'chip'
    b.textContent = label
    b.addEventListener('pointerdown', (e) => e.preventDefault()) // 点击不抢焦点，键盘不收起
    b.addEventListener('click', onClick)
    bar.appendChild(b)
  }
  for (const [label, text] of SNIPPETS) add(label, () => insert(text))
  add('撤销', () => undo(view))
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
      keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
      markdown(),
      syntaxHighlighting(blogHighlight),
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
  $('preview').innerHTML = renderMarkdown(view.state.doc.toString())
}

// ---------- 编辑 / 预览切换 ----------
function showPane(name) {
  const edit = name === 'edit'
  $('pane-edit').classList.toggle('active', edit)
  $('pane-preview').classList.toggle('active', !edit)
  $('tab-edit').classList.toggle('active', edit)
  $('tab-preview').classList.toggle('active', !edit)
  if (!edit) renderPreview()
}
$('tab-edit').onclick = () => showPane('edit')
$('tab-preview').onclick = () => showPane('preview')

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
