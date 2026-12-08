---
permalink: /RyansRenderingKit/QuickStart/
title: QuickStart
createTime: 2026/12/08 00:16:49
---

# 快速开始

## 1. 导入

### ✦ Maven 仓库
本库[已上传至Maven Central](https://mvnrepository.com/artifact/io.github.hotpad100c/ryansrenderingkit)。因此只需要在`build.gradle` 加入依赖即可。

如果你使用 Architectury Loom / Fabric Loom，这里通常已经包含：

```gradle
repositories {
    mavenCentral()
}
```

如果不存在，请添加。随后，在你的`build.gradle` ,`dependencies {}` 中加入：

### ✦ 添加依赖

::: info
如果有必要，可以把本库直接打进你的模组 JAR 中。在 Fabric Loader，如果多个模组同时打包同一个子模组，一般会自动进行去重，只加载其中一个版本（通常是最新的兼容版本），而不会重复加载多个副本导致冲突。
:::

```gradle
dependencies {
    modImplementation "io.github.hotpad100c:ryansrenderingkit:{版本号}"
}
```

`版本号` 请前往最新版本页面查看：
[https://mvnrepository.com/artifact/io.github.hotpad100c/ryansrenderingkit](https://mvnrepository.com/artifact/io.github.hotpad100c/ryansrenderingkit)

## 2. 基础操作

### 添加形状

用 `ShapeGenerator` 构建形状，再调用 `ShapeRegistry.add(id, shape)` 把它加入世界：

```java
SphereShape coolSphere = ShapeGenerator.generateSphere()
        .pos(new Vec3(100, 70, 100))
        .radius(2.5f)
        .color(Color.BLUE)
        .build(RenderHint.DYNAMIC);

ShapeHandle handle = ShapeRegistry.add(
        Compat.id("my_mod", "cool_sphere"),
        coolSphere
);
```

`add` 返回一个 `ShapeHandle`。它持有形状的 ID 与性状自己（实例），之后也可以用它移除形状：

```java
handle.id();      // 形状的 ID
handle.shape();   // 形状实例
handle.remove();  // 移除形状及其子形状
```

:::info
每个形状都由一个 ID 标识（格式如 `modid:path/to/shape`）。用已存在的 ID 再次 `add`，会替换掉原来的形状。
`Compat.id(namespace, path)` 便利工具在所有支持的版本上都能创建这个 ID，无需关心当前版本使用的是 `ResourceLocation` 还是 `Identifier`（1.21.11上下）。
:::

ID 是可选的。不关心 ID 时，可以使用：

| 方法 | 作用 |
| --- | --- |
| `ShapeRegistry.add(shape)` | 以自动生成的 ID 添加，形状一直存在，直到被移除 |
| `ShapeRegistry.addTransient(shape)` | 只绘制一帧，之后自动移除。适合每帧重新提交的临时图形 |

:::warning
所有对形状的添加、移除和修改都必须在客户端（渲染）线程上进行，否则 `ShapeRegistry` 会抛出 `IllegalStateException`。
:::

### 渲染提示（RenderHint）

构建形状时，`build(RenderHint)` 决定它的绘制方式：

| RenderHint | 绘制方式 | 适合 |
| --- | --- | --- |
| `DYNAMIC` | 每帧重新生成顶点 | 会移动、旋转、变形、变色的形状 |
| `STATIC` | 加入时构建一次并缓存到显存，之后直接复用 | 数量多、长期不变的形状，例如区域标记、范围框 |

`STATIC` 形状按所在位置被分组到 64×64×64 的区域中，每个区域一份缓存。加入或移除一个形状时，只会重建它所在的区域。要更新一个 `STATIC` 形状，用同一个 ID 重新 `add` 即可。

:::tip
文本、方块、物品、实体形状由 Minecraft 自身的渲染器绘制，直接调用无参的 `build()`。
:::

### 每帧逻辑：transform 回调

形状可以拥有一个每帧执行一次的回调，在构建时通过 `.transform(...)` 设置：

```java
SphereShape coolSphere = ShapeGenerator.generateSphere()
        //其它构建参数...
        .transform(transformer -> {                       // [!code ++]
            float time = Minecraft.getInstance().level.getGameTime(); // [!code ++]
            transformer.setShapeWorldRotationDegrees(0, time * 3, 0); // [!code ++]
        })                                                // [!code ++]
        .build(RenderHint.DYNAMIC);
```

回调传入该形状的 `transformer`，通过它控制形状每一帧的位置、旋转、缩放和模型参数；`transformer.getShape()` 返回形状实例本身。

:::info
`STATIC` 形状只在构建缓存时执行一次回调。需要每帧运动的形状请使用 `DYNAMIC`。
:::

构建之后也可以替换回调：

```java
coolSphere.setTransformFunction(t -> { /* ... */ });
```

:::tip
持有形状实例时，也可以在任何其它逻辑（tick 事件、命令、网络包处理等）中直接修改它，只要是在客户端线程上。
:::

### 变位 / 变形

每个形状都拥有一个 `Transformer`（或其子类），描述并控制形状的可变属性：位置、旋转、缩放，以及半径、分段数、线宽等模型参数。修改它们会在下一帧生效，并在新旧值之间平滑插值。

`Shape` 本身也提供了常用的快捷方法：

```java
shape.setWorldPosition(new Vec3(0, 80, 0));        // 平滑移动到目标位置
shape.forceSetWorldPosition(new Vec3(0, 80, 0));   // 立即跳到目标位置，不插值
shape.setWorldRotation(new Vector3f(0, 45, 0));    // 角度制
shape.setLocalScale(new Vec3(2, 2, 2));
```

<LinkCard title="变换器" href="/RyansRenderingKit/Transformer/" description="变换器特性介绍" />

### 外观与状态

```java
shape.setBaseColor(new Color(255, 0, 0, 128));  // 基础颜色（含透明度）
shape.getBaseColor();

shape.disable();   // 暂停绘制和 transform 回调，形状仍保留在世界中
shape.enable();
shape.enabled();

shape.isSeeThrough();  // 是否穿墙可见
shape.isTransient();   // 是否为一帧形状
shape.getId();
```

### 父子层级

形状可以组成层级。子形状跟随父形状的世界变换，在此基础上叠加自己的变换：

```java
parent.addChild(child);        // 或 child.setParent(parent)

ShapeRegistry.add(Compat.id("my_mod", "solar/sun"), parent);
ShapeRegistry.add(Compat.id("my_mod", "solar/earth"), child);
```

- 子形状同样需要通过 `ShapeRegistry.add` 加入，才会被绘制。
- 移除父形状时，它的所有子形状会一起被移除。
- `child.setParent(null)` 让子形状脱离层级。
- `getParent()`、`getChildren()` 用于遍历层级。

### 视线检测

`shape.isPlayerLookingAt()` 从相机沿视线方向发出射线，与形状当前的世界空间模型求交：

```java
if (shape.isPlayerLookingAt().hit) {
    shape.setBaseColor(Color.YELLOW);
}
```

### 存储数据

每个形状内部维护一张以 `String` 为键的数据表，用于挂载自定义状态：

```java
shape.putCustomData("isHolding", true);
boolean holding = shape.getCustomData("isHolding", false);  // 第二个参数为默认值
shape.removeCustomData("isHolding");
```

### 移除形状

```java
handle.remove();                                              // 通过 ShapeHandle
coolSphere.discard();                                         // 通过形状实例
ShapeRegistry.remove(Compat.id("my_mod", "cool_sphere"));     // 通过 ID
ShapeRegistry.removeAll(Compat.id("my_mod", "solar"));        // 移除 my_mod:solar 及其下所有 my_mod:solar/... 形状
```

`removeAll` 按 ID 路径分组移除，适合给同一功能的形状共用一个前缀，例如 `my_mod:selection/...`，需要时一次清空。
