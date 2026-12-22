<script setup lang="ts">
import { Layout } from 'vuepress-theme-plume/client'
import RrkVersions from '../components/rrk/RrkVersions.vue'
</script>

<template>
  <Layout>
    <template #sidebar-nav-before>
      <RrkVersions />
    </template>
  </Layout>
</template>
