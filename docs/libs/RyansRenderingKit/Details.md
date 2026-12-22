---
permalink: /RyansRenderingKit/Details/
title: 概念与原理
createTime: 2026/12/08 00:22:23
---

> 本篇文档记录本库的目的，概念与实现详细。以方便日后维护的进行。



## 核心概念
- 形状 (Shape)
> 最基本的单元。此库中所有可渲染的对象都是 Shape 的子类。一个形状持有自己的模型顶点、索引缓冲区，以及一个控制其在世界中位置、旋转、大小和其它信息的变换器（transformer）。形状只保存数据，通过访问器读写。

- 构建器 (Builder)
> 流式辅助类，通过可读的链式调用构造形状。`ShapeGenerator` 是入口，为每种形状提供构建器，例如 `ShapeGenerator.generateSphere()`。

- 变换器 (Transformer)
> 图形对象核心之一。每个形状都拥有一个 DefaultTransformer（或其子类，如 BoxTransformer、CylinderTransformer 等），存储图形的位置、旋转、缩放与模型参数，并在目标值与当前值之间插值。

- 形状注册表 (ShapeRegistry)
> 添加与移除形状的唯一入口。`add` 返回 `ShapeHandle`，`addTransient` 添加只绘制一帧的形状。注册表根据形状的 `RenderLayer` 把它交给对应的层。

- 渲染提示 (RenderHint)
> `DYNAMIC`：每帧重新生成顶点。`STATIC`：构建一次后缓存在显存中，按 64 格区域分组，区域内有形状增删或改变时只重建该区域。

- 渲染层 (RenderLayer)
> `TRIANGLES`、`LINES`、`OBJECTS`。同层形状共享拓扑、剔除与混合设置，一起绘制；`OBJECTS` 层的形状（文本、方块、物品、实体）通过 Minecraft 自身的渲染器绘制。

- 帧渲染器 (FrameRenderer)
> 每帧按层绘制：先绘制 `DYNAMIC` 批量形状，再绘制缓存的 `STATIC` 区域，最后绘制 `OBJECTS` 层；之后清理一帧形状。半透明形状按到相机的距离从远到近排序，保证混合正确。

- 渲染时代 (Era)
> 不同 Minecraft 版本的渲染管线差异很大。本库按版本区间划分为六个时代，每个时代有独立的后端（`Era.BACKEND`）、Mixin 与文本 / 方块 / 物品 / 实体渲染器，上层代码对所有版本完全一致：
>
> | 时代 | 版本 |
> | --- | --- |
> | `glstate` | 1.14.4 |
> | `legacy` | 1.15.2 – 1.16.5 |
> | `gl` | 1.17 – 1.20.1 |
> | `meshdata` | 1.20.6 – 1.21.4 |
> | `pipeline` | 1.21.5 – 1.21.11 |
> | `submit` | 26.1 及以上 |

## 问题的本质

在 Minecraft 世界中进行渲染时，几乎所有渲染内容都需要依托某个**对象实例**作为载体。  
例如，实体渲染由实体实例支撑；方块实体渲染由方块实体实例支撑；而流体、地形与天空等内容，则由世界实例支撑。

这些对象实例为渲染系统提供了完整的数据来源与状态控制机制，使运算逻辑能够以一种**与实际渲染过程解耦的方式**被组织和操作。换言之，渲染系统并不直接关心世界的逻辑结构，而是通过对象实例间接获取所需的一切信息；同理，实例不关心自己被如何渲染，其仅仅执行逻辑运算，并向渲染器提供必要的数据。

当开发者需要实现自定义渲染内容时，有时可以**复用现有的对象实例与渲染流程**。  
例如，在渲染苦力怕的爆炸倒计时时，我们可以直接利用苦力怕实例的数据，以及苦力怕渲染器既有的渲染循环：苦力怕实例负责提供位置、爆炸计时器等状态信息，而世界渲染器和苦力怕渲染器则会根据实体位置自动完成模型矩阵的变换，绘制准备等。开发者所需要做的，仅是在原有模型渲染的基础上，额外绘制一段文本即可。

然而，如果开发者需要实现一种**不同于任何现有渲染循环的全新渲染内容**，那么就无法再依赖既有的对象体系。此时，开发者必须自行控制整个过程：包括矩阵的构造与变换、顶点数据的组织方式，以及用于支撑渲染内容的各类必要数据的计算与维护。然而在实际开发中，同时设计对象逻辑与渲染逻辑并非一件容易的事情。

正因如此，本库试图提供一种面向对象的渲染操作抽象框架。  
Shape 实例负责保存实际的空间坐标、顶点等几何数据，而库内的其它模块则根据这些数据完成变换、顶点计算、数据上传与绘制等具体流程，从而实现渲染逻辑与渲染内容之间的解耦。

## Shape对象

> 每一个渲染内容都被视为一个顶点与相关数据的集合，称作“图形”。

## 图形的构成

在本库中，每个形状对象内部维护着这样的数据：

::: file-tree

- Shape.class
  - id   图形的标识符，`getId()`
  - transformer  Transformer类，图形的位置等信息，`getTransformer()`
  - transformFunction  每帧执行的回调，传入transformer，`getTransformFunction()` / `setTransformFunction()`
  - ticker  每 tick 执行的回调，传入形状实例，`getTicker()` / `setTicker()`
  - renderHint  DYNAMIC 或 STATIC，`renderHint()`
  - renderLayer  所在的渲染层，`renderLayer()`
  - parent  可能的父图形，`getParent()` / `setParent()`
  - children  子图形列表，`getChildren()` / `addChild()`
     - …
  - enabled  是否绘制并执行回调，`enabled()` / `enable()` / `disable()`
  - baseColor  图形的基础颜色，`getBaseColor()` / `setBaseColor()`
  - seeThrough  是否穿墙可见，`isSeeThrough()`
  - transient  是否为一帧形状，`isTransient()`
  - modelVertexes  模型顶点，`getModelVertexes()`
  - indexBuffer  顶点的连接顺序，`getIndexBuffer()`
  - customData  自定义数据表，`putCustomData()` / `getCustomData()` / `removeCustomData()`
    - …

:::
