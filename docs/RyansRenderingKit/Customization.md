---
permalink: /RyansRenderingKit/Customization/
title: Customization
createTime: 2026/12/08 00:21:55
---

# 自定义图形

本库内置的图形类型较为基础，在部分场景下需要通过自定义图形来满足渲染需求。本文档说明如何定义并实现自定义图形。

自定义图形可以采用两种绘制方式：

- 使用本库提供的 `VertexBuilder` 写入顶点。适用于只包含颜色的几何图形，图形会自动获得变换、层级、插值、视线检测、`DYNAMIC` / `STATIC` 缓存等全部能力。
- 放入 `OBJECTS` 层，自行接管绘制。适用于需要贴图或 Minecraft 自身渲染器的内容，例如内置的文本、方块、物品、实体形状。

## Shape 类的基础结构

`Shape` 是本库中**所有可绘制图形的抽象基类**。它负责四件事：

1. **描述图形的几何数据**
2. **管理图形的变换**
3. **维护父子层级关系**
4. **参与渲染流程**

自定义图形时，通常只需要实现第 1 部分，按需覆盖第 4 部分。

### 构造

`Shape` 的构造方法接收绘制方式、transform 回调、颜色、中心位置与是否穿墙可见：

```java
public class CustomQuadShape extends Shape {

    public CustomQuadShape(RenderHint hint,
                           Consumer<DefaultTransformer> transform,
                           Color color, Vec3 center, boolean seeThrough) {
        super(hint.toRenderingType(), transform, color, center, seeThrough);
        generateRawGeometry(false);
    }
}
```

需要额外可插值参数（半径、尺寸等）的图形，可以在构造方法中把 `this.transformer` 替换为对应的 `DefaultTransformer` 子类，参见 [变换器](/RyansRenderingKit/Transformer/)。

### 定义几何数据

在 `generateRawGeometry` 中生成几何数据：

```java
protected abstract void generateRawGeometry(boolean lerp);
```

该方法负责填充两个字段：

* `modelVertexes`（`List<Vec3>`）：图形的**模型顶点**
* `indexBuffer`（`int[]`）：索引缓冲，定义顶点的绘制顺序。三角形层每 3 个索引组成一个三角形，线条层每 2 个索引组成一条线段

模型顶点使用以 (0, 0, 0) 为中心的局部坐标。渲染时，`Shape` 会依次应用父级变换与自身的 world、local、matrix 变换，把它们映射到世界坐标。

`lerp` 为 `true` 时，请使用插值后的参数生成顶点（例如 `getRadius(true)`）。这样参数变化时，几何形状会逐帧平滑过渡。

外部读取纯模型几何数据请使用 `getModelVertexes()` 与 `getIndexBuffer()`。`getModel(true)` 返回的顶点时应用全部变换后的世界坐标。

#### 示例 1：四边形

```java
public class CustomQuadShape extends Shape {

    // 构造方法见上文

    @Override
    protected void generateRawGeometry(boolean lerp) {
        modelVertexes.clear();

        modelVertexes.add(new Vec3(-0.5, -0.5, 0)); // 0
        modelVertexes.add(new Vec3( 0.5, -0.5, 0)); // 1
        modelVertexes.add(new Vec3( 0.5,  0.5, 0)); // 2
        modelVertexes.add(new Vec3(-0.5,  0.5, 0)); // 3

        indexBuffer = new int[]{
            0, 1, 2,
            2, 3, 0
        };
    }
}
```

加入世界的方式与内置形状相同：

```java
ShapeRegistry.add(
        Compat.id("my_mod", "quad"),
        new CustomQuadShape(RenderHint.DYNAMIC, t -> {}, Color.ORANGE, new Vec3(0, 80, 0), false)
);
```

### 选择渲染层

每个形状都属于一个 `RenderLayer`，同一层的形状被一合批绘制：

| RenderLayer | 内容 |
| --- | --- |
| `TRIANGLES` | 三角形，填充面 |
| `LINES` | 线段 |
| `OBJECTS` | 自行绘制的形状，例如文本、方块、物品、实体 |

形状所在的层按以下顺序确定：

1. 覆盖 `renderLayer()`：

   ```java
   @Override
   public RenderLayer renderLayer() {
       return RenderLayer.LINES;
   }
   ```

2. 通过 `ShapeRegistry.register` 为图形类指定层。子类会继承最近的父类的注册：

   ```java
   ShapeRegistry.register(CustomGridShape.class, RenderLayer.LINES);
   ```

3. 根据标记接口推断：实现 `EmptyMesh` 的进入 `OBJECTS`，实现 `DrawableLine` 的进入 `LINES`，其余会进入 `TRIANGLES`。

### 自定义绘制：drawInternal

默认的 `drawInternal` 以 `baseColor` 为颜色，按 `indexBuffer` 的顺序写出顶点。需要逐顶点颜色、线宽等效果时，你需要覆盖它：

```java
@Override
protected void drawInternal(VertexBuilder builder) {
    builder.putVertex(modelVertexes.get(0), Color.RED);
    builder.putVertex(modelVertexes.get(1), Color.GREEN);
    builder.putVertex(modelVertexes.get(2), Color.BLUE);
}
```

`VertexBuilder` 常用方法：

| 方法 | 作用 |
| --- | --- |
| `putColor(Color)` / `putColor(int argb)` | 设置之后顶点使用的颜色 |
| `putVertex(Vec3)` | 以当前颜色写入一个顶点 |
| `putVertex(Vec3, Color)` | 以指定颜色写入一个顶点 |
| `putLineSegment(Vec3 start, Vec3 end, float width)` | 写入一条线段，法线与线宽自动处理 |
| `putLineSegment(start, end, width, Color startColor, Color endColor)` | 写入一条两端颜色渐变的线段 |

顶点位置使用**模型坐标**，变换矩阵由 `Shape` 在调用 `drawInternal` 前完成设置。

#### 示例 2：网格线

```java
public class CustomGridShape extends Shape implements DrawableLine {

    private final int cells;
    private final float width;

    public CustomGridShape(RenderHint hint, Consumer<DefaultTransformer> transform,
                           Color color, Vec3 center, int cells, float width) {
        super(hint.toRenderingType(), transform, color, center, false);
        this.cells = cells;
        this.width = width;
        generateRawGeometry(false);
    }

    @Override
    protected void generateRawGeometry(boolean lerp) {
        modelVertexes.clear();
        float half = cells / 2f;
        for (int i = 0; i <= cells; i++) {
            float o = i - half;
            modelVertexes.add(new Vec3(o, 0, -half));
            modelVertexes.add(new Vec3(o, 0,  half));
            modelVertexes.add(new Vec3(-half, 0, o));
            modelVertexes.add(new Vec3( half, 0, o));
        }
        indexBuffer = new int[modelVertexes.size()];
        for (int i = 0; i < indexBuffer.length; i++) indexBuffer[i] = i;
    }

    @Override
    protected void drawInternal(VertexBuilder builder) {
        Era.BACKEND.applyLineWidth(width);
        builder.putColor(getBaseColor());
        for (int i = 0; i + 1 < indexBuffer.length; i += 2) {
            builder.putLineSegment(modelVertexes.get(indexBuffer[i]), modelVertexes.get(indexBuffer[i + 1]), width);
        }
    }
}
```

实现 `DrawableLine` 使它进入 `LINES` 层，`Era.BACKEND.applyLineWidth` 是模组提供的快捷方法，可以让线宽在所有支持的版本上一致生效。
