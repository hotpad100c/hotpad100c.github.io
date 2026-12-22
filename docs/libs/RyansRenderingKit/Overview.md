---
pageLayout: home
home: true
permalink: /RyansRenderingKit/Overview/
config:
  - type: doc-hero
    full: false
    hero:
      name: Ryan'sRenderingKit
      text: 化繁为简
      tagline: 一个面向对象的渲染支持库
      image: /RyansRenderingKit/media/logo.webp
      actions:
        - theme: brand
          text: 快速开始
          link: /RyansRenderingKit/QuickStart/
        - theme: alt
          text: Github仓库
          link: https://github.com/hotpad100c/ryansrenderingkit/tree/MultiVersion
        - theme: alt
          text: JitPack
          link: https://jitpack.io/#hotpad100c/ryansrenderingkit
        - theme: alt
          text: 1.x 旧版文档
          link: /RyansRenderingKit/v1/Overview/
  - type: custom
title: 概览
createTime: 2026/12/08 00:16:49
---
<script setup>
import RepoCard from 'vuepress-theme-plume/features/RepoCard.vue'
</script>

# RyansRenderingKit 使用文档

<RepoCard repo="hotpad100c/ryansrenderingkit" />

:::: demo-wrapper

Ryan's Rendering Kit 是一个为 Minecraft 开发的 Fabric 模组库，它提供了一套==声明式的、面向对象的图形管理方式。==

通过将复杂的三维图形渲染过程抽象成简单直观的对象操作，开发者能够无需关心**图形行为**之外的其它渲染技术细节，大大提高工作效率。

该库可以在 ==1.14.4 到 26.4== 的 Minecraft 中运行。

还在用 1.x？请看 [1.x 旧版文档](/RyansRenderingKit/v1/Overview/) 或 [从 1.x 迁移](/RyansRenderingKit/Migration/)。

::::

## 基础工作流

使用该库的工作流程相当简单。

::: timeline

- 声明

  使用链式构建器构建一个形状，通过 `ShapeRegistry.add` 加入世界，拿到它的 `ShapeHandle`。

- 操纵

  在外部，或图形的 `transformer` 回调函数内自由地修改图形的信息，定义它的行为。

- 释放

  在图形不再使用时，调用 `handle.remove()`，或通过 `ShapeRegistry.remove` 按 ID 移除。

:::
