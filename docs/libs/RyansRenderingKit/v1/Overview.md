---
pageLayout: home
home: true
permalink: /RyansRenderingKit/v1/Overview/
config:
  - type: doc-hero
    full: false
    hero:
      name: Ryan'sRenderingKit 1.x
      text: 旧版文档
      tagline: 新项目请使用 2.x
      image: /RyansRenderingKit/media/logo.webp
      actions:
        - theme: brand
          text: 查看 2.x 文档
          link: /RyansRenderingKit/Overview/
        - theme: alt
          text: 1.x 快速开始
          link: /RyansRenderingKit/v1/QuickStart/
        - theme: alt
          text: 从 1.x 迁移到 2.x
          link: /RyansRenderingKit/Migration/
  - type: custom
title: 概览（1.x）
createTime: 2026/12/22 23:30:00
---

# RyansRenderingKit 1.x 使用文档

这里是 1.x 的文档，适合仍在使用旧版的模组。1.x 已不再更新。

Maven Central 上最新的 1.x 是 ==1.3.0==，支持 Minecraft 1.17.1 到 26.3。

## 基础工作流

::: timeline

- 声明

  使用链式构建器构建一个形状，通过 `ShapeManagers.addShape` 加入世界。

- 操纵

  在外部，或图形的 `transformer` 回调函数内修改图形的信息，定义它的行为。

- 释放

  在图形不再使用时，调用它的 `discard()`，或通过 `ShapeManagers.removeShape` 按 ID 移除。

:::

## 各页

- [快速开始](/RyansRenderingKit/v1/QuickStart/)
- [Transformer 系统](/RyansRenderingKit/v1/Transformer/)
- [示例与参考](/RyansRenderingKit/v1/Examples/)
- [自定义图形](/RyansRenderingKit/v1/Customization/)
- [概念与原理](/RyansRenderingKit/v1/Details/)
