---
permalink: /RyansRenderingKit/Examples/
title: 示例与参考
createTime: 2026/12/08 00:16:49
---

每个示例都包含游戏内的实际画面和对应的完整代码，画面由同一份代码在 Minecraft 26.3 中拍摄。

示例中的 `pos` 是形状所在的世界坐标，`id(...)` 与 `gameTime()` 是下面两个辅助函数：

@snippet helpers

所有示例共用 `examples/` 前缀，因此可以一次清空：

```java
ShapeRegistry.removeAll(Compat.id("my_mod", "examples"));
```

:::tip
在游戏中运行 `/ryansRenderingKit_DEBUG toggle`，可以在玩家前方看到库自带的[测试场景](https://github.com/hotpad100c/ryansrenderingkit/blob/MultiVersion/src/main/java/ml/mypals/ryansrenderingkit/test/Debug.java)。
:::

## 基础图形

### 圆形

:::: tabs#circle

@tab:active 面圆形

@example face_circle 填充圆形。形状不会改变，所以使用 STATIC

@tab 线圆形

@example line_circle 线框圆形，同时使用本地旋转与世界旋转

::::

### 球体

:::: tabs#sphere

@tab:active 穿墙可见

@example sphere 左：seeThrough(true)；右：seeThrough(false)

@tab 父子层级

@example sphere_family 三级父子层级：太阳上下浮动并自转，地球和月球跟随

子形状的 `pos` 是相对父形状的位置。父形状旋转时，子形状绕着它公转。

::::

### OBJ 模型

:::: tabs#3dmodel

@tab:active 模型

@example obj_model 旋转的 OBJ 模型，玩家看着它时变红

`model` 指向资源包中的 `.obj` 文件，这里用的是库自带的示例模型。

@tab 轮廓线

@example obj_outline 只绘制模型的边

::::

### 圆锥体

:::: tabs#cone

@tab:active 实心圆锥

@example cone 旋转的圆锥，分段数在 3 到 23 之间变化

分段数越少越接近棱锥，越多越圆滑。

@tab 线框圆锥

@example cone_wire 同样的变化，只绘制边

:::warning
在 2.2.0 及更早版本中，线框圆锥和线框圆柱总是显示为白色，`color` 与 `setBaseColor` 对它们不起作用。
:::

::::

### 圆柱体

:::: tabs#cylinder

@tab:active 实心圆柱

@example cylinder 三个变换层各自移动一个方向

三层变换的区别见 [Transformer 系统](/RyansRenderingKit/Transformer/)。

@tab 线框圆柱

@example cylinder_wire 绕竖直方向旋转的线框圆柱

:::warning
在 2.2.0 及更早版本中，线框圆锥和线框圆柱总是显示为白色，`color` 与 `setBaseColor` 对它们不起作用。
:::

::::

### 线条

:::: tabs#lines

@tab:active 单线段

@example line 起点固定，终点上下摆动

@tab 条带线

@example strip_line 旋转的螺旋线，每帧更新顶点

生成螺旋顶点的函数：

@snippet spiral

::::

### 盒子

:::: tabs#box

@tab:active 面盒子

@example box_face 只有面的盒子

@tab 动态尺寸

@example box_growing 面盒子在两种尺寸之间平滑切换，白色线框标出最大尺寸

@tab 线框盒子

@example box_wire 只有 12 条棱的盒子

@tab 面 + 线盒子

@example wireframed_box 同时绘制面和棱

面与棱的颜色、是否穿墙可见可以分别设置。

::::

盒子有两种构造方式：

| `construction` | 位置与大小的来源 |
| --- | --- |
| `CENTER_AND_DIMENSIONS` | `pos` 是中心，`size` 是尺寸 |
| `CORNERS` | `aabb` 给出两个对角 |

## 文本图形

:::: tabs#text

@tab:active 公告牌文本

@example text_billboard 始终面向玩家的多行文本，上下浮动

文本支持 Minecraft 颜色代码。

@tab 逐行添加文本

@example text_lines String 与 Component 可以混用

`Component` 自带的颜色优先于这一行的颜色。构建之后可以逐行修改：

```java
label.setText(0, "新的内容");
label.setText(1, Component.translatable("block.minecraft.dirt"));
label.setColor(0, Color.GREEN);
```

`Component.literal` 与 `Component.translatable` 从 Minecraft 1.19 起可用，更早的版本请用 `new TextComponent(...)` 与 `new TranslatableComponent(...)`。

::::

## Minecraft 内置元素

:::: tabs#minecraft

@tab:active 方块

@example block 方块形状。pos 是方块的最小角，而不是中心

@tab 物品

@example item 旋转的物品形状

@tab 实体

@example entity 用玩家自己作为实体形状

::::

这些形状由 Minecraft 自身的渲染器绘制，直接调用无参的 `build()`。`light(240)` 表示完全亮度。

## 交互：抓取与测量

两个小球可以用鼠标左键抓取，线段和文字跟随它们实时更新：

@example measure 按住左键拖动小球，显示两点之间的距离

小球的抓取由下面这个通用函数处理，可以用在任何形状上：

@snippet handle_mouse_grab

## ticker 示例

`ticker` 每个客户端 tick 执行一次，说明见 [快速开始](/RyansRenderingKit/QuickStart/)。三个示例共用下面的辅助函数：

@snippet ticker_helpers

:::: tabs#ticker

@tab:active 平滑移动

@example ticker_smooth 每 tick 移动 0.2 格

`DYNAMIC` 形状会在 tick 之间插值，所以移动是平滑的。

@tab STATIC 形状

@example ticker_static STATIC 形状没有插值，每次跳一格

`setWorldPosition` 会自动刷新缓存。`STATIC` 形状只适合偶尔改变，持续运动的形状请使用 `DYNAMIC`。

@tab 停止与恢复

@example ticker_stopping 每 20 tick 停止或恢复一次

::::

## DrawScope 示例

`DrawScope`（2.2.0 起提供）让一个形状单独绘制，示例和说明见 [自定义图形](/RyansRenderingKit/Customization/#单独绘制-drawscope)。
