---
permalink: /RyansRenderingKit/v1/Customization/
title: 自定义图形（1.x）
createTime: 2026/12/22 23:30:00
---

::: warning 这是 1.x 的文档
1.x 已不再更新，新项目请使用 [2.x](/RyansRenderingKit/Customization/)。从 1.x 升级见 [迁移说明](/RyansRenderingKit/Migration/)。
:::

继承 `Shape` 可以定义自己的图形。多数情况下只需要生成几何数据，变换、层级和绘制由本库处理。

## 定义几何数据

在 `generateRawGeometry` 中填充两个字段：

* `modelVertexes`（`List<Vec3>`）：图形的模型顶点，使用以 (0, 0, 0) 为中心的局部坐标
* `indexBuffer`（`int[]`）：顶点的绘制顺序。三角形每 3 个索引一组，线段每 2 个索引一组

### 示例 1：四边形

@snippet custom_quad

## 注册图形类

1.x 按图形的类决定用哪个管理器绘制。自定义的类必须先注册，否则 `addShape` 会抛出 `NullPointerException`：

@snippet custom_register

| 管理器 | 内容 |
| --- | --- |
| `ShapeManagers.TRIANGLES_SHAPE_MANAGER` | 三角形，填充面 |
| `ShapeManagers.LINES_SHAPE_MANAGER` | 线段 |

注册只对这个类本身有效，它的子类要单独注册。

## 自定义绘制：drawInternal

默认的 `drawInternal` 以 `baseColor` 为颜色，按 `indexBuffer` 的顺序写出顶点。需要逐顶点颜色、线宽等效果时覆盖它。

### 示例 2：网格线

@snippet custom_grid

需要贴图或其他高级效果时，让图形实现 `EmptyMesh`，用 `VertexBuilderGetter.registerEmptyShapeBuilder(类, ShapeManagers.NON_SHAPE_OBJECTS)` 注册，然后在 `drawInternal` 中自行完成绘制。
