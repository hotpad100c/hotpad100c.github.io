<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

/** 库文档的画面：静态图，或滚动到时才加载、播放的无声循环视频 */
const props = defineProps<{ lib: string, name: string, alt?: string, video?: boolean, width?: string, height?: string }>()
const base = `/${props.lib}/media/${props.name}`
const el = ref<HTMLVideoElement>()
const reduced = ref(false)
let observer: IntersectionObserver | undefined

onMounted(() => {
  if (!el.value) return
  reduced.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduced.value) return
  observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) el.value?.play().catch(() => {})
    else el.value?.pause()
  }, { threshold: 0.2 })
  observer.observe(el.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <figure class="rrk-media">
    <video
      v-if="video" ref="el" :src="`${base}.mp4`" :poster="`${base}.webp`" :aria-label="alt" :controls="reduced"
      width="960" height="540" muted loop playsinline preload="none"
    />
    <img
      v-else :src="`${base}.webp`" :alt="alt" :width="width ?? 1280" :height="height ?? 720" loading="lazy"
      :style="width ? { aspectRatio: `${width} / ${height}`, maxWidth: `min(100%, ${width}px)` } : undefined"
    >
    <figcaption v-if="alt">{{ alt }}</figcaption>
  </figure>
</template>
