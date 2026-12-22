// 通过 GitHub REST API 读写仓库文件（只需细粒度 Token 的 Contents 读写权限）
const API = 'https://api.github.com'

function headers(token) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  }
}

const utf8ToBase64 = (s) => {
  const bytes = new TextEncoder().encode(s)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}
const base64ToUtf8 = (b64) => {
  const bin = atob(b64.replace(/\n/g, ''))
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export async function listPosts({ repo, branch, token }) {
  const res = await fetch(`${API}/repos/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`, { headers: headers(token) })
  if (!res.ok) throw new Error(`列出失败：HTTP ${res.status}`)
  const { tree } = await res.json()
  const dir = 'docs/posts/'
  return tree
    .filter((i) => i.type === 'blob' && i.path.startsWith(dir) && /\.mdx?$/i.test(i.path))
    .map((i) => ({ path: i.path, name: i.path.slice(dir.length) }))
}

export async function readFile({ repo, branch, token, path }) {
  const res = await fetch(`${API}/repos/${repo}/contents/${encodeURI(path)}?ref=${encodeURIComponent(branch)}`, { headers: headers(token) })
  if (!res.ok) throw new Error(`读取失败：HTTP ${res.status}`)
  const data = await res.json()
  return { text: base64ToUtf8(data.content), sha: data.sha }
}

export async function writeFile({ repo, branch, token, path, text, sha, message }) {
  const res = await fetch(`${API}/repos/${repo}/contents/${encodeURI(path)}`, {
    method: 'PUT',
    headers: { ...headers(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, content: utf8ToBase64(text), sha, branch }),
  })
  if (res.status === 409) throw new Error('冲突：文件在别处已被修改，请重新打开后再保存')
  if (!res.ok) throw new Error(`保存失败：HTTP ${res.status}`)
  const data = await res.json()
  return data.content.sha
}
