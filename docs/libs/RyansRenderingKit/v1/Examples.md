---
permalink: /RyansRenderingKit/v1/Examples/
title: 示例与参考（1.x）
createTime: 2026/12/22 23:30:00
---

::: warning 这是 1.x 的文档
1.x 已不再更新，新项目请使用 [2.x](/RyansRenderingKit/Examples/)。从 1.x 升级见 [迁移说明](/RyansRenderingKit/Migration/)。
:::

这里是 1.x 写法的示例代码。画面请看 2.x 的 [示例与参考](/RyansRenderingKit/Examples/)，同名示例的效果基本相同。

示例中的 `pos` 是形状所在的世界坐标，`id(...)` 与 `gameTime()` 是下面两个辅助函数：

@snippet helpers

示例按 Minecraft 26.3 编写。旧版本中部分 Minecraft 类名不同，例如 `Identifier` 在 1.21.10 及以下叫 `ResourceLocation`。

## 基础图形

### 圆形

:::: tabs#v1circle

@tab:active 面圆形

@snippet face_circle

@tab 线圆形

@snippet line_circle

::::

### 球体

:::: tabs#v1sphere

@tab:active 穿墙可见

@snippet sphere

@tab 父子层级

@snippet sphere_family

::::

### OBJ 模型

:::: tabs#v1model

@tab:active 模型

@snippet obj_model

@tab 轮廓线

@snippet obj_outline

::::

### 圆锥体

:::: tabs#v1cone

@tab:active 实心圆锥

@snippet cone

@tab 线框圆锥

@snippet cone_wire

:::warning
线框圆锥和线框圆柱总是显示为白色，`color` 与 `setBaseColor` 对它们不起作用。
:::

::::

### 圆柱体

:::: tabs#v1cylinder

@tab:active 实心圆柱

@snippet cylinder

@tab 线框圆柱

@snippet cylinder_wire

:::warning
线框圆锥和线框圆柱总是显示为白色，`color` 与 `setBaseColor` 对它们不起作用。
:::

::::

### 线条

:::: tabs#v1lines

@tab:active 单线段

@snippet line

@tab 条带线

@snippet strip_line

生成螺旋顶点的函数：

@snippet spiral

::::

### 盒子

:::: tabs#v1box

@tab:active 面盒子

@snippet box_face

@tab 线框盒子

@snippet box_wire

@tab 面 + 线盒子

@snippet wireframed_box

::::

## 文本图形

@snippet text_billboard

## Minecraft 内置元素

:::: tabs#v1minecraft

@tab:active 方块

@snippet block

@tab 物品

@snippet item

@tab 实体

@snippet entity

::::

## 交互：抓取与测量

两个小球可以用鼠标左键抓取，线段和文字跟随它们实时更新：

@snippet measure

小球的抓取由下面这个通用函数处理：

@snippet handle_mouse_grab
