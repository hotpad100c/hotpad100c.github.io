---
permalink: /RyansRenderingKit/Migration/
title: 从 1.x 迁移
createTime: 2026/12/22 23:30:00
---

2.x 换了添加形状的入口和渲染方式的名称，其余的构建器和变换写法基本不变。1.x 的文档在 [这里](/RyansRenderingKit/v1/Overview/)。

## 主要区别

| | 1.x | 2.x |
| --- | --- | --- |
| 发布位置 | Maven Central | JitPack |
| 版本号 | `1.3.0+1.21.11` | `2.2.0-mc1.21.11` |
| Minecraft 版本 | 1.17.1 到 26.3 | 1.14.4 到 26.4 |
| 缓存的形状 | 修改后要重新添加 | 修改后自动刷新，或调用 `refresh()` |
| 每 tick 回调 | 没有 | `.ticker(...)` |
| 自定义图形 | 必须先注册类 | 自动判断，也可以注册 |

## 写法对照

| 1.x | 2.x |
| --- | --- |
| `ShapeManagers.addShape(id, shape)` | `ShapeRegistry.add(id, shape)` |
| `ShapeManagers.addShape(shape)`，只绘制一次 | `ShapeRegistry.addTransient(shape)` |
| `ShapeManagers.removeShape(id)` | `ShapeRegistry.remove(id)` |
| `ShapeManagers.removeShapes(root)` | `ShapeRegistry.removeAll(root)` |
| `build(RenderingType.BATCH)`、`build(RenderingType.IMMEDIATE)` | `build(RenderHint.DYNAMIC)` |
| `build(RenderingType.BUFFERED)` | `build(RenderHint.STATIC)` |
| `shape.transformer` | `shape.getTransformer()` |
| `shape.baseColor = color` | `shape.setBaseColor(color)` |
| `shape.parent`、`shape.children` | `shape.getParent()`、`shape.getChildren()` |
| `new ResourceLocation(...)`、`Identifier.fromNamespaceAndPath(...)` | `Compat.id(...)`，所有版本通用 |
| `VertexBuilderGetter.registerShapeBuilder(类, 管理器)` | `ShapeRegistry.register(类, RenderLayer)` |

:::warning 容易忽略的变化
- `ShapeRegistry.add(shape)` 不写 ID 时，形状会一直存在。1.x 的 `addShape(shape)` 只绘制一次，对应的是 `addTransient`。
- `removeAll` 按 `/` 分组移除，`removeShapes` 按 ID 的开头匹配。例如移除 `my_mod:solar` 时，1.x 会连 `my_mod:solar_panel` 一起移除，2.x 不会。
- 2.x 的添加、移除和修改必须在客户端（渲染）线程上进行，否则会抛出 `IllegalStateException`。
:::
