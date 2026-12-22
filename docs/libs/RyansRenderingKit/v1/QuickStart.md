---
permalink: /RyansRenderingKit/v1/QuickStart/
title: 快速开始（1.x）
createTime: 2026/12/22 23:30:00
---

::: warning 这是 1.x 的文档
1.x 已不再更新，新项目请使用 [2.x](/RyansRenderingKit/QuickStart/)。从 1.x 升级见 [迁移说明](/RyansRenderingKit/Migration/)。
:::

## 1. 导入

1.x 发布在 [Maven Central](https://central.sonatype.com/artifact/io.github.hotpad100c/ryansrenderingkit)。在 `build.gradle` 中加入仓库和依赖：

```gradle
repositories {
    mavenCentral()
}

dependencies {
    modImplementation "io.github.hotpad100c:ryansrenderingkit:1.3.0+1.21.11"
}
```

版本号的格式是 `{本库版本}+{Minecraft 版本}`。Minecraft 26.1 及以上请把 `modImplementation` 换成 `implementation`。

## 2. 基础操作

### 添加形状

用 `ShapeGenerator` 构建形状，再调用 `ShapeManagers.addShape(id, shape)` 把它加入世界：

@snippet quickstart_sphere

其中 `id(...)` 与 `gameTime()` 是两个辅助函数：

@snippet helpers

每个形状都由一个 ID 标识。`addShape(shape)` 不需要 ID，添加的形状**只绘制一次，之后自动移除**，不能使用 `BUFFERED`。

### 渲染类型（RenderingType）

| RenderingType | 绘制方式 | 适合 |
| --- | --- | --- |
| `BATCH` | 每帧生成顶点，同类形状合并绘制 | 大多数会变化的形状 |
| `IMMEDIATE` | 每帧生成顶点，逐个绘制 | 少量形状 |
| `BUFFERED` | 加入时构建一次并缓存到显存 | 不会改变的形状 |

:::warning
`BUFFERED` 形状加入后再修改不会生效，因为缓存不会自动重建。需要修改时，用同一个 ID 再次 `addShape`。
:::

文本、方块、物品、实体形状由 Minecraft 自身的渲染器绘制，直接调用无参的 `build()`。

### 每帧逻辑：transform 回调

构建时用 `.transform(...)` 设置的回调每帧执行一次，传入该形状的 `transformer`，通过它控制位置、旋转、缩放和模型参数；`transformer.getShape()` 返回形状实例。`BUFFERED` 形状只在构建缓存时执行它。

持有形状实例时，也可以在其他逻辑中直接修改它：

@snippet quickstart_use

三个变换层的区别见 [Transformer 系统](/RyansRenderingKit/v1/Transformer/)。

### 父子层级

`parent.addChild(child)` 让子形状跟随父形状。子形状同样需要通过 `addShape` 加入，才会被绘制。

### 移除形状

@snippet quickstart_remove
