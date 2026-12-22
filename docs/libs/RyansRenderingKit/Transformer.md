---
permalink: /RyansRenderingKit/Transformer/
title: Transformer 系统
createTime: 2026/12/08 00:16:49
---

Transformer 系统支持三种变换层级：**世界（world）**、**本地（local）** 和 **视觉（matrix）**。

它们在语义和作用范围上的区别如下：

- **world（世界变换）**  
  表示图形在世界坐标系中的位置、旋转与缩放。  
  该层级会影响图形的射线计算结果。

- **local（本地变换）**  
  基于 world 层变换之上的额外偏移，包括位置、旋转与缩放。
  该层级同样会影响图形的射线计算。

- **matrix（视觉变换）**  
  在 world 与 local 变换结果的基础上施加的纯视觉偏移，
  该层级**不参与射线计算**：画面移动了，视线检测的位置不变。

三层依次叠加，子图形会跟随父图形的全部三层变换。

@example transform_layers 白点是各自的世界位置。world 旋转让方块绕它公转，local 旋转让方块在偏移后的位置自转，matrix 只移动画面

其中 `cube` 只是创建方块的辅助函数：

@snippet cube

## DefaultTransformer（默认变换器）

> 所有变换器的父类，默认的变换器。通过 `shape.getTransformer()` 或 transform 回调的参数获得。

- **关键方法**：
  - `getShape()`：返回所属的形状。
  - `getTickDelta()`：当前帧的 tick 插值进度，用于和玩家、实体等的插值位置对齐。
  - `syncLastToTarget()`：把所有层的当前值直接同步为目标值（跳过插值动画）。也可以只同步某一项，例如 `transformer.world.position.syncLastToTarget()`。
  - **Getter/Setter**：
    - `getShapeWorldPivot(boolean lerp)`、`setShapeWorldPivot(Vec3 v)`：世界位置。
    - `getShapeWorldScale(boolean lerp)`、`setShapeWorldScale(Vec3 v)`：世界缩放。
    - `getShapeWorldRotation(boolean lerp)`、`setShapeWorldRotation(Quaternionf q)` 或 `setShapeWorldRotationDegrees(float x, y, z)`：世界旋转。
    - local 层与 matrix 层有同名方法：`setShapeLocalPivot`、`setShapeMatrixRotationDegrees` 等。
    - 简便 getter 如 `getWorldPivot()`、`getLocalScale()`、`getMatrixRotation()`，返回插值后的值（等价于 `lerp = true`）。
    - `world()`、`local()`、`matrix()`：直接取得对应的 `TransformLayer`。

## Shape 上的快捷方法

常用的变换也可以直接在形状上调用，不必先取得 transformer：

| 方法 | 对应层 |
| --- | --- |
| `setWorldPosition(Vec3)` / `setWorldRotation(Vector3f)` / `setWorldScale(Vec3)` | world |
| `setLocalPosition(Vec3)` / `setLocalRotation(Vector3f)` / `setLocalScale(Vec3)` | local |
| `setRenderPivot(Vec3)` / `setRenderRotation(Vector3f)` / `setRenderScale(Vec3)` | matrix |

旋转使用角度制。每个方法都有对应的 `forceSet...` 版本，例如 `forceSetWorldPosition`：它会立即跳到目标值，不经过插值。适合拖拽、传送这类需要形状精确跟手的场景。

## TransformLayer（单层变换）

> 上方 DefaultTransformer 中实际用于管理位置、旋转和缩放的角色。world、local、matrix 各是一个 TransformLayer。

需要对某一层单独操作时，可以直接取得它：

```java
TransformLayer world = shape.getTransformer().world();

world.setPosition(new Vec3(0, 80, 0));
world.setRotationDegrees(0, 45, 0);
world.setScale(new Vec3(2, 2, 2));

Vec3 target = world.getPosition(false);   // 目标值
Vec3 current = world.getPosition(true);   // 插值后的当前值

world.syncLastToTarget();                 // 整层跳到目标值
world.position.syncLastToTarget();        // 只让位置跳到目标值
```

| 字段 | 类型 | 默认值 |
| --- | --- | --- |
| `position` | Vec3Transformer | (0, 0, 0) |
| `rotation` | QuaternionTransformer | 无旋转 |
| `scale` | Vec3Transformer | (1, 1, 1) |

:::tip
直接修改 `STATIC` 形状的变换器后，需要调用 `shape.refresh()` 才会重建缓存。
:::

## ValueTransformer 及其子类

> ValueTransformer 是抽象基类，用于处理不同数据类型的目标值与当前值的插值。

- **子类**：
  - **Vec3Transformer**（Vec3 类型）：处理分量。
  - **QuaternionTransformer**（Quaternionf 类型）：处理旋转。
  - **FloatTransformer**（Float 类型）：处理简单差值，用于半径、线宽等。
  - **IntTransformer**（Integer 类型）：处理整数差值，用于段数等。

## ModelInfoLayer 及其子类

> 用于管理图形位置、旋转和缩放以外的模型信息。

- **子类**（路径在 `shapeModelInfoTransformer` 目录）：
  - **BoxModelInfo**：管理盒形尺寸（Vec3Transformer dimension）。
  - **CircleModelInfo**：管理圆形参数（IntTransformer segments, FloatTransformer radius）。
  - **LineModelInfo**：管理线宽（FloatTransformer width）。
  - **TwoPointLineModelInfo**（扩展 LineModelInfo）：管理起点/终点（Vec3Transformer start/end）。

## 形状特定 Transformer 子类

DefaultTransformer 被扩展以支持形状特定逻辑：
- **BoxTransformer**：添加 BoxModelInfo，用 `setDimension(Vec3)` 改变盒子尺寸。
- **CylinderTransformer**：添加 CircleModelInfo 和 FloatTransformer（height），用于圆柱和圆锥体。
- **FaceCircleTransformer**：添加 CircleModelInfo（`setRadius`、`setSegment`）。用于圆面与球体。
- **LineCircleTransformer**：添加 CircleModelInfo 和 LineModelInfo。
- **SimpleLineTransformer**：添加 LineModelInfo（用于线宽）。
- **TwoPointsLineTransformer**：添加 TwoPointLineModelInfo（`setStart`、`setEnd`、`setWidth`）。
