<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vuepress/client'

/** RRK 文档侧栏顶部的版本切换：跳到另一版的同名页，没有同名页时去概览 */
const ROOT = '/RyansRenderingKit/'
const SHARED = ['Overview', 'QuickStart', 'Transformer', 'Examples', 'Customization', 'Details']
const route = useRoute()
const inDocs = computed(() => route.path.startsWith(ROOT))
const old = computed(() => route.path.startsWith(`${ROOT}v1/`))
const page = computed(() => {
  const name = route.path.replace(ROOT, '').replace(/^v1\//, '').split('/')[0]
  return SHARED.includes(name) ? name : 'Overview'
})
</script>

<template>
  <nav v-if="inDocs" class="rrk-versions" aria-label="文档版本">
    <RouterLink :to="`${ROOT}${page}/`" :class="{ active: !old }" :aria-current="old ? undefined : 'true'">2.x</RouterLink>
    <RouterLink :to="`${ROOT}v1/${page}/`" :class="{ active: old }" :aria-current="old ? 'true' : undefined">1.x</RouterLink>
  </nav>
</template>

<style scoped>
.rrk-versions { display: flex; margin: 16px 0 8px; border: 1px solid var(--vp-c-divider); }
.rrk-versions a { flex: 1; padding: 4px 0; font-size: 14px; text-align: center; color: var(--vp-c-text-2); }
.rrk-versions a:hover { color: var(--vp-c-brand-1); }
.rrk-versions a.active { font-weight: 600; color: var(--vp-c-brand-1); background: var(--vp-c-brand-soft); }
</style>
