---
title: 物品实体自行嵌入方块现象解析
date: 2026-12-11
permalink: /posts/item-self-VoxelAlign/
tags: [TMC, Entity]
---

这篇文章，我们描述以下现象：
> 一般烧车时，内容掉落物在矿车死亡的格内散落，矿车掉落物本身则卡在炼药锅中并被漏斗吸走。
> 在部分烧车架构中，极小概率下，矿车烧毁后，内容掉落也会进入吸取矿车本身的漏斗。经过观察，原因在于内容掉落物主动对自己进行了VoxelAlign（又称FloatAlign）。

::: info 影响范围
文中代码取自 `Minecraft 26.3`，实验也在该版本进行。不过该现象理论上在 1.13 至今的所有版本中都存在（待验证）。
:::

## 一、现象、结论与实测布局

### 1.1 核心结论

::: details TL;DR

> 1. **碰撞容差允许 `1E-7` 以内的重叠**：原版碰撞代码中存在多处“差距不足 `1E-7` 时当作没碰到”的判断，实体因此可以与方块碰撞箱重叠不超过 `1E-7` 而不被挡住。社区常说的 **VoxelAlign** 就是利用了这个特性（例如对齐后的矿车可以被侧面的粘液块凭空拉动），而且不只是矿车能触发。

> 2. **嵌入存在两条路径**：
> * **正面飞入（仅限非完整方块）**：**实体通过这条路径首次嵌进方块**。移动前，游戏会将实体碰撞箱沿本 tick 位移拉长成“运动包围盒”来收集周围方块。对于炼药锅这类非完整方块，判断相交的 `Shapes.joinIsNotEmpty` 会将相距 `1E-7` 以内的重合抹掉。当运动包围盒伸入方块不超过 `1E-7` 时，该方块的碰撞箱根本不会被收集，实体因此可以直接飞入。
> * **侧向滑入（完整与非完整方块均可）**：**嵌入后的实体通过这条路径贴墙滑动**。沿某一轴求碰撞距离时，`VoxelShape.collideX` 会把另外两个轴上的“通道”各向内缩进 `1E-7`，通道即实体碰撞箱在这两个轴上扫过的范围。侧面重叠不超过 `1E-7` 的方块不在通道内，因此不会阻止实体沿移动轴前进。

> 3. **掉落物生成时，可能因随机动量自行发生嵌入**：矿车烧毁、容器破碎、投掷器发射的掉落物均有随机位置与动量，物品因此有概率自己嵌进周围方块。

> 4. **嵌入后不会被挤出**：物品一般卡入方块时会尝试将自己推出，但检测自身是否卡在方块内时，会先用 `deflate(1.0E-7)` 将碰撞箱向内缩小 `1E-7`，因此检测不到上述重叠，不会被推出方块。

> 5. **漏斗能吸取发生嵌入的物品实体**：漏斗吸取范围使用严格的 `AABB.intersects`，没有 `1E-7` 容差。这意味着发生嵌入的物品看似完全不在漏斗上方、也无法被漏斗阻挡移动，却依然会被吸走。在这套烧车装置中，矿车内容物会被原本只回收矿车的漏斗吸走，导致故障。

> 6. **触发条件极其苛刻**：按这套布局，第 8 tick 嵌入炼药锅并被下方漏斗吸走，要求初速度落在宽约 `1.4E-8` 的窗口内。要同时得到合适的位置与动量，随机数生成器需要连续输出 19 个满足条件的内部状态。矿车掉落所用的世界随机数共有 $2^{48}$ 种内部状态，实测自然触发概率低至几百万分之一。不过，用模组枚举出能命中该窗口的“爆破点种子”（发生嵌入时世界随机数的初始内部状态）后，可以在游戏内用真实矿车稳定复现。

:::

### 1.2 实测烧车布局
::: details 布局
看源码前，先列出实测使用的烧车布局。图中坐标均为方块坐标：

![实测烧车布局](media/item-embed/layout-3d.png)

炼药锅西壁 `x = 21` 是下方漏斗吸取范围的西边界。正常情况下，物品被炼药锅西壁阻挡，不会被漏斗吸入。但在极端情况下，物品嵌入西壁后就会进入漏斗吸取范围。
:::

---

## 二、原版机制：`1E-7` 容差与“穿墙被吸”

### 2.1 `1E-7` 容差的来由与碰撞流程

实体移动后会重建碰撞箱，重建时产生浮点舍入误差，坐标越大误差越大。实体尺寸用 `float` 定义，玩家是 `0.6F`，矿车是 `0.98F`，这些值本身就和十进制写法有微小偏差，碰撞箱边缘因此很少落在整齐的数上。Mojang 大概率是为了应对这类误差，才在形状相交和碰撞距离计算中使用 `1E-7` 的容差，代码里定义为常量 `Shapes.EPSILON`。

`Entity.move` 的做法是先将**目标位移**交给碰撞方法 `collide`，拿到**实际位移**后再叠加到当前位置上。

::: collapse
- :+ Entity.move()

  ```java
  public void move(final MoverType moverType, Vec3 delta) {
      ...  //蜘蛛网减速，活塞推动等的处理
      {
          Vec3 movement = this.collide(delta); // 碰撞后的实际位移（运动包围盒由这里的 delta 生成）
          double movementLength = movement.lengthSqr();
          // 仅在实际位移的平方 > 1E-7，或与原位移的平方差 < 1E-7 时才更新位置。
          // 注意这里比的是长度平方，1E-7 对应的实际长度约为 3.2E-4。
          if (movementLength > 1.0E-7 || delta.lengthSqr() - movementLength < 1.0E-7) { // [!code highlight]
              ...
              this.setPos(pos.add(movement));
          }
          ...
          boolean xCollision = !Mth.equal(delta.x, movement.x);// x 方向是否受阻，用于计算 horizontalCollision
          ...
          float blockSpeedFactor = this.getBlockSpeedFactor();
          this.setDeltaMovement(this.getDeltaMovement().multiply(blockSpeedFactor, 1.0, blockSpeedFactor));//来自下方方块的减速
      }
  }


```

:::

![Entity.move 执行流程](media/item-embed/move-flow.svg)

进入 `collide` 后，一个方块碰撞箱要挡住物品，需要依次经过两步：

::: details collide

```java
private Vec3 collide(final Vec3 movement) {
    AABB aabb = this.getBoundingBox();
    List<VoxelShape> entityColliders = this.level().getEntityCollisions(this, aabb.expandTowards(movement)...);
    Vec3 movementStep = movement.lengthSqr() == 0.0 ? movement : collideBoundingBox(this, movement, aabb, this.level(), entityColliders); // [!code focus]
    ...  
    return movementStep;
}

```

:::

::: collapse

* :+ collideBoundingBox()
```java
public static Vec3 collideBoundingBox(Entity source, Vec3 movement, AABB boundingBox, Level level, List<VoxelShape> entityColliders) { // [!code focus]
    // 第一步：收集碰撞箱。查询范围是当前碰撞箱沿位移方向拉长后的“运动包围盒” // [!code focus]
    List<VoxelShape> colliders = collectCollidersIgnoringWorldBorder(source, level, entityColliders, boundingBox.expandTowards(movement)); // [!code focus]
    // 第二步：逐轴计算位移 // [!code focus]
    return collideWithShapes(movement, boundingBox, colliders); // [!code focus]
} // [!code focus]

```



:::

::: details collideWithShapes

```java
private static Vec3 collideWithShapes(final Vec3 movement, final AABB boundingBox, final List<VoxelShape> shapes) {
    if (shapes.isEmpty()) {
        return movement;
    }
    Vec3 resolvedMovement = Vec3.ZERO;
    // 轴的结算顺序：先算 Y 轴，再按 X、Z 中位移较大的一轴先算// [!code focus]
    for (Direction.Axis axis : Direction.axisStepOrder(movement)) {// [!code focus]
        double axisMovement = movement.get(axis);// [!code focus]
        if (axisMovement != 0.0) {// [!code focus]
            // 用走完前面几个轴后的碰撞箱，计算当前轴最多能走多远// [!code focus]
            double collision = Shapes.collide(axis, boundingBox.move(resolvedMovement), shapes, axisMovement);// [!code focus]
            resolvedMovement = resolvedMovement.with(axis, collision);// [!code focus]
        }
    }
    return resolvedMovement;
}


```

:::

![两步碰撞判定](media/item-embed/two-gates.svg)

---

### 2.2 正面嵌入：运动包围盒与 `IndirectMerger` 容差

正面嵌入源于第一步的**运动包围盒**与**非完整方块相交判定**。

#### 1. 运动包围盒生成

移动前，游戏会用 `AABB.expandTowards` 把实体当前的碰撞箱沿目标位移拉长，得到一个“运动包围盒”，用来筛出沿途可能碰到的方块碰撞箱。
::: details expandTowards

```java
public AABB expandTowards(final double xa, final double ya, final double za) {
    double minX = this.minX, maxX = this.maxX;   // y、z 同理
    if (xa < 0.0) {
        minX += xa;    
    } else if (xa > 0.0) {
        maxX += xa;    
    }
    ...
    return new AABB(minX, minY, minZ, maxX, maxY, maxZ);
}

```

:::

#### 2. `VoxelShape` 与相交检测

运动包围盒覆盖移动途中可能经过的所有方块，并用于收集这些方块。收集时需要判断每个方块是否真的与运动包围盒相交。

**VoxelShape**：沿 x、y、z 三个轴各切几刀，把方块划成一个个小格，再给每个小格标上 1（实）或 0（空）。以炼药锅为例，x、z 轴按每 1/8 格均匀切分，y 轴则不均匀切分，切分点在 `0, 3/16, 1/4, 1/2, 3/4, 1`。

![炼药锅的 VoxelShape](media/item-embed/cauldron-shape.svg)

将方块放入世界时，只需把这套形状整体平移到对应方块坐标上（例如放在 `21 -59 -2`，x 轴格线变为 `21, 21.125, …, 22`）。实体的 AABB 也可以通过 `Shapes.create(box)` 包装成最简单的 VoxelShape：三个轴上各只有首尾两条格线，内部是一个实心小格。

在第一步中，`level.getBlockCollisions(entity, box)` 逐格检查运动包围盒包围的方块。
::: details getBlockCollisions()

```java
// 遍历范围：box 每条边先向外扩 1E-7，再向外扩一格。多扩一格是为了顾及移动中的活塞、栅栏等超出自身方块的碰撞体。
int x0 = Mth.floor(box.minX - 1.0E-7) - 1;
int x1 = Mth.floor(box.maxX + 1.0E-7) + 1;
...
this.entityShape = Shapes.create(box);          // 把运动包围盒换算为 VoxelShape

protected T computeNext() {
    while (this.cursor.advance()) {
        ...
        BlockState blockState = chunk.getBlockState(this.pos);
        VoxelShape blockShape = this.context.getCollisionShape(blockState, this.collisionGetter, this.pos);
        if (blockShape == Shapes.block()) {
            // 完整方块：严格的 AABB 相交
            if (this.box.intersects(x, y, z, x + 1.0, y + 1.0, z + 1.0)) { // [!code highlight]
                return this.resultProvider.apply(this.pos, blockShape.move(this.pos));
            }
        } else {
            // 非完整方块：用 VoxelShape 的布尔运算判断相交，有容差
            VoxelShape shape = blockShape.move(this.pos);
            if (!shape.isEmpty() && Shapes.joinIsNotEmpty(shape, this.entityShape, BooleanOp.AND)) { // [!code highlight]
                return this.resultProvider.apply(this.pos, shape);
            }
        }
    }
    return this.endOfData();
}

```

:::
其中，完整方块使用严格的 `AABB.intersects`，对重叠检测非常精确。

::: details intersects()

```java
public boolean intersects(double minX, double minY, double minZ, double maxX, double maxY, double maxZ) {
    return this.minX < maxX && this.maxX > minX
        && this.minY < maxY && this.maxY > minY
        && this.minZ < maxZ && this.maxZ > minZ;
}


```

:::

而炼药锅、灵魂沙、漏斗、铁活板门等非完整方块使用 `Shapes.joinIsNotEmpty(shape, this.entityShape, AND)`，这里存在容差机制。

`joinIsNotEmpty` 按体素逐格判交，比对前需先把两个形状的格线合并到同一套网格上（见上文对 VoxelShape 的说明）。
具体做法是：对每个轴调用 `createIndexMerger` 合并两个形状的格线，再逐格检查是否两边都为实心。

::: details joinIsNotEmpty()

```java
public static boolean joinIsNotEmpty(final VoxelShape first, final VoxelShape second, final BooleanOp op) {
    ...
    for (Direction.Axis axis : AxisCycle.AXIS_VALUES) {
        // 某个轴上一个形状的最大值比另一个的最小值还小 1E-7 以上，必然不相交
        if (first.max(axis) < second.min(axis) - 1.0E-7) return false; // [!code highlight]
        if (second.max(axis) < first.min(axis) - 1.0E-7) return false; // [!code highlight]
    }
    // 对于每个轴，把两个形状的格线合并成一组共同的格线
    IndexMerger xMerger = createIndexMerger(1, first.getCoords(X), second.getCoords(X), ...);
    IndexMerger yMerger = createIndexMerger(..., first.getCoords(Y), second.getCoords(Y), ...);
    IndexMerger zMerger = createIndexMerger(..., first.getCoords(Z), second.getCoords(Z), ...);
    // 在合并后的每个小格里，看两个形状是不是都实心
    return joinIsNotEmpty(xMerger, yMerger, zMerger, first.shape, second.shape, op);
}

```

:::

![第一步：收集碰撞箱](media/item-embed/collect.svg)

以当前场景为例：物品实体的运动包围盒与炼药锅的格线不同，因此会选用 `IndirectMerger` 归并两组格线：

::: details IndirectMerger 构造函数

```java
public IndirectMerger(DoubleList first, DoubleList second, boolean firstOnlyMatters, boolean secondOnlyMatters) {
    double lastValue = Double.NaN;
    ...
    while (true) {
        ...
        // 取两组里较小的下一个格线（相差不到 1E-7 时优先取 first 的）
        boolean choseFirst = !ranOutOfFirst && (ranOutOfSecond || first.getDouble(firstIndex) < second.getDouble(secondIndex) + 1.0E-7);
        if (choseFirst) { firstIndex++; ... } else { secondIndex++; ... }

        int currentFirstIndex = firstIndex - 1;
        int currentSecondIndex = secondIndex - 1;
        double nextValue = choseFirst ? first.getDouble(currentFirstIndex) : second.getDouble(currentSecondIndex);
        if (!(lastValue >= nextValue - 1.0E-7)) { // [!code highlight]
            // 新格线离上一条格线超过 1E-7时，作为一条新的格线写入结果
            this.firstIndices[resultIndex] = currentFirstIndex;
            this.secondIndices[resultIndex] = currentSecondIndex;
            this.result[resultIndex] = nextValue;
            resultIndex++;
            lastValue = nextValue;
        } else {
            // 新格线离上一条格线不到 1E-7：不新增格线，只把上一条格线对应的"两个形状各自的小格编号"
            // 更新成当前的编号。也就是说，这两条格线之间那段不到 1E-7 宽的小格被抹掉了。
            this.firstIndices[resultIndex - 1] = currentFirstIndex;
            this.secondIndices[resultIndex - 1] = currentSecondIndex;
        }
    }
}


```

:::

做 `AND` 运算时，`firstOnlyMatters` 和 `secondOnlyMatters` 均为 `false`（`canSkipFirst`、`canSkipSecond` 为 `true`），只要某条格线落在另一方的范围之外，就会被直接跳过。

**手算示例**：`first` 为炼药锅（x 格线 `21, 21.125, …, 22`，第 0 格 `[21, 21.125]` 是实心的西侧壁），`second` 为物品运动包围盒（x 方向 `[20.75 + 嵌入深度, 21 + 嵌入深度]`）。

当**嵌入深度 = 5E-8** 时：

| 步骤 | 比较的两条格线 | 选中的格线 | 处理结果 |
| --- | --- | --- | --- |
| 1 | 炼药锅的 21 与物品的 20.75000005 | 物品的 20.75000005 | 炼药锅的格线还没开始（`firstIndex == 0`），这条格线被跳过 |
| 2 | 炼药锅的 21 与物品的 21.00000005 | 炼药锅的 21 | 写入第一条格线 `r0 = 21`，记录它对应炼药锅的第 0 格和物品的第 0 格 |
| 3 | 炼药锅的 21.125 与物品的 21.00000005 | 物品的 21.00000005 | 与上一条已写入的格线 `r0` 只差 `5E-8`，不超过 `1E-7`：**不新增格线**，直接并入 `r0`，并把 `r0` 记录的格号改为炼药锅第 0 格、物品第 1 格 |
| 4 | 物品的格线已全部取完 | 炼药锅剩下的 21.125、21.25 等 | 物品的格线已经结束（`ranOutOfSecond`），炼药锅剩下的格线全部跳过 |

最终只有一条格线（`resultLength = 1`），无法构成任何小格，`joinIsNotEmpty` 返回 `false`。**`[21, 21.00000005]` 这段实心重叠在第 3 步被抹掉了。**`BlockCollisions` 未收集该炼药锅，物品按原速完成位移，停在 `maxX = 21 + 5E-8`。

当**嵌入深度 = 2E-7** 时：第 3 步与 `r0` 相差 `2E-7 > 1E-7`，新增格线 `r1 = 21.0000002`，得到两侧均为实心的区间 `[r0, r1]`，返回 `true`。炼药锅被收集，并在第二步把物品精确挡在 `maxX = 21`。

![joinIsNotEmpty 合并 x 轴格线](media/item-embed/join-steps.svg)

![正面嵌入过程](media/item-embed/embed-steps.svg)

---

### 2.3 侧向滑入：第二步 `VoxelShape.collideX` 的通道容差

收集到的形状交给 `Shapes.collide`，逐个调用 `VoxelShape.collideX`（三个轴共用一份代码，通过 `AxisCycle` 将当前计算的移动轴转成 `a` 轴，垂直于移动轴的另外两个轴转成 `b`、`c` 轴）：

::: details Shapes.collide 与 VoxelShape.collideX

```java
public static double collide(final Direction.Axis axis, final AABB moving, final Iterable<VoxelShape> shapes, double distance) {
    for (VoxelShape shape : shapes) {
        if (Math.abs(distance) < 1.0E-7) {
            return 0.0;              // 剩余距离不到 1E-7：直接视为 0
        }
        distance = shape.collide(axis, moving, distance);
    }
    return distance;
}

protected double collideX(final AxisCycle transform, final AABB moving, double distance) {
    if (this.isEmpty()) return distance;
    if (Math.abs(distance) < 1.0E-7) return 0.0;
    ...
    double maxA = moving.max(aAxis);
    double minA = moving.min(aAxis);
    // a 轴：物品当前占据的小格范围，两端各向内缩 1E-7
    int aMin = this.findIndex(aAxis, minA + 1.0E-7);
    int aMax = this.findIndex(aAxis, maxA - 1.0E-7); // [!code highlight]
    // b、c 轴（垂直于移动轴的另外两个轴）：物品的"通道"，两端也各向内缩 1E-7
    int bMin = Math.max(0, this.findIndex(bAxis, moving.min(bAxis) + 1.0E-7)); // [!code highlight]
    int bMax = Math.min(this.shape.getSize(bAxis), this.findIndex(bAxis, moving.max(bAxis) - 1.0E-7) + 1); // [!code highlight]
    int cMin = Math.max(0, this.findIndex(cAxis, moving.min(cAxis) + 1.0E-7)); // [!code highlight]
    int cMax = Math.min(this.shape.getSize(cAxis), this.findIndex(cAxis, moving.max(cAxis) - 1.0E-7) + 1); // [!code highlight]
    int aSize = this.shape.getSize(aAxis);
    if (distance > 0.0) {
        // 往正方向走：从物品前方的小格开始，找通道里第一个实心小格
        for (int a = aMax + 1; a < aSize; a++) {
            for (int b = bMin; b < bMax; b++) {
                for (int c = cMin; c < cMax; c++) {
                    if (this.shape.isFullWide(inverse, a, b, c)) {
                        double newDistance = this.get(aAxis, a) - maxA;   // 到这个小格前表面的距离
                        if (newDistance >= -1.0E-7) { // [!code highlight]
                            distance = Math.min(distance, newDistance);
                        }
                        return distance;
                    }
                }
            }
        }
    } else if (distance < 0.0) {
        ...   // 往负方向走：与上面对称
    }
    return distance;
}


```

:::

这里包含三处容差：

1. **b、c 轴通道缩进 `1E-7`（侧向滑入的来源）**：假设物品在 x 方向已嵌入炼药锅西侧壁（`maxX = 21 + 嵌入深度`），现在沿 **y 轴**下落。此时通道是 **x 和 z 轴**，`findIndex(x, 21 + 嵌入深度 − 1E-7)` 落在 21 之前的格子里，从 21 开始的西侧壁不在通道内，下落无阻挡。完整方块在这一步同样不会阻挡。
2. **a 轴范围缩进 `1E-7**`：`aMax = findIndex(maxA − 1E-7)`，前表面伸入某小格不到 `1E-7` 时，仍算在该小格前面，搜索从该小格开始。
3. **`newDistance >= -1.0E-7` 允许回推**：已伸入不超过 `1E-7` 时，`newDistance` 为负的嵌入深度，会把物品回推至墙面。可见第二步本身不会让物品正面继续深入，**正面嵌入只能依靠第一步未收集方块。**

![侧向通道容差](media/item-embed/lane.svg)

![a 轴检测范围缩进与回推](media/item-embed/axis-push.svg)

![侧向滑入](media/item-embed/slide.svg)

---

### 2.4 嵌入状态的维持与失效

* **卡方块检测的盲区**：`ItemEntity.tick` 使用 `deflate(1.0E-7)` 将碰撞箱每个面向内缩小 `1E-7` 后再调用 `noCollision` 检查是否卡住。嵌入深度 ≤ `1E-7` 时，缩小后 `maxX = 21 + 嵌入深度 − 1E-7 ≤ 21`，与炼药锅完全分离，因此 `noPhysics` 保持 `false`，不会触发 `moveTowardsClosestSpace` 把物品推出。
* **下一 tick 的走向**：如果下一 tick 物品继续朝墙移动且运动包围盒伸入超过 `1E-7`，炼药锅会被收集，第二步算出负的嵌入深度将其回推（是否实际更新位置还取决于 `Entity.move` 的位移平方阈值和另外两轴的位移）。如果沿墙面移动，则触发 2.3 节的侧向通道容差，嵌入得以保持。这里只关心嵌入发生的当 tick。

![嵌入状态的维持与失效](media/item-embed/stuck.svg)

---

### 2.5 漏斗吸取判定

漏斗在冷却结束且未被红石锁住时调用 `HopperBlockEntity.suckInItems`：

::: details HopperBlockEntity

```java
public static boolean suckInItems(final Level level, final Hopper hopper) {
    BlockPos blockPos = BlockPos.containing(hopper.getLevelX(), hopper.getLevelY() + 1.0, hopper.getLevelZ());
    BlockState blockState = level.getBlockState(blockPos);              // 漏斗正上方的方块
    Container container = getSourceContainer(level, hopper, blockPos, blockState);
    if (container != null) {
        ...                                                             // 上方是容器：从容器里取物品，不吸取地上的物品实体
    } else {
        // 上方是完整方块（且不带 DOES_NOT_BLOCK_HOPPERS 标签，比如蜂巢就带）：漏斗被挡住，不吸取物品
        boolean isBlocked = hopper.isGridAligned()
            && blockState.isCollisionShapeFullBlock(level, blockPos)
            && !blockState.is(BlockTags.DOES_NOT_BLOCK_HOPPERS);
        if (!isBlocked) {
            for (ItemEntity entity : getItemsAtAndAbove(level, hopper)) {
                if (addItem(hopper, entity)) return true;
            }
        }
        return false;
    }
}

public static List<ItemEntity> getItemsAtAndAbove(final Level level, final Hopper hopper) {
    AABB aabb = hopper.getSuckAabb().move(hopper.getLevelX() - 0.5, hopper.getLevelY() - 0.5, hopper.getLevelZ() - 0.5);
    return level.getEntitiesOfClass(ItemEntity.class, aabb, EntitySelector.ENTITY_STILL_ALIVE);   // 严格相交 // [!code highlight]
}

// Hopper 接口
AABB SUCK_AABB = Block.column(16.0, 11.0, 32.0).toAabbs().get(0);   // 相对漏斗所在格：x 从 0 到 1，z 从 0 到 1，y 从 11/16 到 2


```

:::

在这套布局中（漏斗在 `21 -60 -2`，上方是炼药锅）：

* 炼药锅既非完整方块也非容器，漏斗不被挡住。
* 漏斗吸取范围为 `x ∈ [21, 22]`、`y ∈ [−59.3125, −58]`、`z ∈ [−2, −1]`，采用严格相交 `AABB.intersects`（无 `1E-7` 容差）。
* 正常碰撞下物品最多紧贴到 `maxX = 21`，`21 > 21` 为假，漏斗不会吸入；嵌入后 `maxX = 21 + 嵌入深度 > 21`，触发“仅因嵌入被吸”。
* `ServerLevel.tick` 先执行 `entities` 再执行 `blockEntities`，因此物品第 $k$ tick 嵌入，漏斗只要当 tick 不在冷却且未被锁住，就能在同一 tick 后半段吸走。

![漏斗吸取判定](media/item-embed/hopper-range.svg)

---

### 2.6 原版代码最小实验

直接调用 26.3 原版类 `Shapes`、`VoxelShape`、`AABB` 运行 5 组对照实验（源码见下方，炼药锅按 `AbstractCauldronBlock.SHAPE` 构造并放在 `21 -59 -2`）：

::::: details 实验源码
:::: code-tabs
@tab ShapeExperiment.java

```java
import net.minecraft.core.Direction;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.shapes.BooleanOp;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;
import java.util.List;

public class ShapeExperiment {
    static VoxelShape px(double x0, double y0, double z0, double x1, double y1, double z1) {
        return Shapes.box(x0 / 16, y0 / 16, z0 / 16, x1 / 16, y1 / 16, z1 / 16);
    }

    public static void main(String[] a) {
        VoxelShape cut = Shapes.or(px(0, 0, 4, 16, 3, 12), px(4, 0, 0, 12, 3, 16), px(2, 0, 2, 14, 3, 14), px(2, 4, 2, 14, 16, 14));
        VoxelShape cauldron = Shapes.join(Shapes.block(), cut, BooleanOp.ONLY_FIRST).move(21, -59, -2);
        System.out.println("cauldron X coords: " + cauldron.getCoords(Direction.Axis.X));
        double y = -58.9, z = -1.6;
        System.out.println("== 1. 收集碰撞箱：物品的运动包围盒伸入炼药锅西壁，joinIsNotEmpty(炼药锅, 运动包围盒, AND)");
        for (double d : new double[]{0, 5e-8, 9.9e-8, 1e-7, 1.01e-7, 1.5e-7, 2e-7}) {
            AABB swept = new AABB(21 - 0.25 + d, y, z - 0.125, 21 + d, y + 0.25, z + 0.125);
            boolean hit = Shapes.joinIsNotEmpty(cauldron, Shapes.create(swept), BooleanOp.AND);
            System.out.printf("  嵌入深度=%-8s 相交=%b   （完整方块用的 AABB.intersects: %b）%n", d, hit, swept.intersects(21, -59, -2, 22, -58, -1));
        }
        System.out.println("== 2. 正面飞向炼药锅西壁：起点距墙 0.1，目标位移 dx = 0.1 + 嵌入深度");
        for (double d : new double[]{5e-8, 2e-7}) {
            AABB box = new AABB(21 - 0.1 - 0.25, y, z - 0.125, 21 - 0.1, y + 0.25, z + 0.125);
            double dx = 0.1 + d;
            AABB swept = box.expandTowards(dx, 0, 0);
            List<VoxelShape> shapes = Shapes.joinIsNotEmpty(cauldron, Shapes.create(swept), BooleanOp.AND) ? List.of(cauldron) : List.of();
            double got = Shapes.collide(Direction.Axis.X, box, shapes, dx);
            System.out.printf("  嵌入深度=%-6s 收集到炼药锅=%b  实际 dx=%.17g  移动后 maxX-21=%.3e%n", d, !shapes.isEmpty(), got, box.maxX + got - 21);
        }
        System.out.println("== 3. x 方向已嵌入后沿 y 下落 0.5：VoxelShape.collide(Y)");
        for (double d : new double[]{5e-8, 2e-7}) {
            AABB box = new AABB(21 - 0.25 + d, -58.7, z - 0.125, 21 + d, -58.45, z + 0.125);
            double got = cauldron.collide(Direction.Axis.Y, box, -0.5);
            System.out.printf("  嵌入深度=%-6s 目标位移 -0.5，实际位移 %.17g%n", d, got);
        }
        System.out.println("== 4. 漏斗吸取范围（21 -60 -2）：严格相交");
        AABB suck = new AABB(0, 11 / 16.0, 0, 1, 2, 1).move(21, -60, -2);
        for (double d : new double[]{0, 5e-8}) {
            AABB item = new AABB(21 - 0.25 + d, -58.98, -1.75, 21 + d, -58.73, -1.5);
            System.out.printf("  maxX=21+%s  被吸取范围覆盖=%b%n", d, suck.intersects(item));
        }
        System.out.println("== 5. 卡方块检测 deflate(1E-7)：嵌入深度 5E-8 的碰撞箱内缩后是否仍与炼药锅相交");
        AABB emb = new AABB(21 - 0.25 + 5e-8, y, z - 0.125, 21 + 5e-8, y + 0.25, z + 0.125).deflate(1.0E-7);
        System.out.println("  " + Shapes.joinIsNotEmpty(cauldron, Shapes.create(emb), BooleanOp.AND));
    }
}

```

@tab CauldronShapeDump.java

```java
import net.minecraft.core.Direction;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.shapes.*;
public class CauldronShapeDump {
    static VoxelShape px(double x0,double y0,double z0,double x1,double y1,double z1){return Shapes.box(x0/16,y0/16,z0/16,x1/16,y1/16,z1/16);}
    public static void main(String[] a){
        VoxelShape cut=Shapes.or(px(0,0,4,16,3,12),px(4,0,0,12,3,16),px(2,0,2,14,3,14),px(2,4,2,14,16,14));
        VoxelShape c=Shapes.join(Shapes.block(),cut,BooleanOp.ONLY_FIRST);
        for(Direction.Axis ax:Direction.Axis.values()) System.out.println(ax+" "+c.getCoords(ax));
        var X=c.getCoords(Direction.Axis.X);var Y=c.getCoords(Direction.Axis.Y);var Z=c.getCoords(Direction.Axis.Z);
        StringBuilder sb=new StringBuilder();
        for(int i=0;i<X.size()-1;i++)for(int j=0;j<Y.size()-1;j++)for(int k=0;k<Z.size()-1;k++){
            double x=(X.getDouble(i)+X.getDouble(i+1))/2,y=(Y.getDouble(j)+Y.getDouble(j+1))/2,z=(Z.getDouble(k)+Z.getDouble(k+1))/2;
            boolean s=Shapes.joinIsNotEmpty(c,Shapes.create(new AABB(x-1e-3,y-1e-3,z-1e-3,x+1e-3,y+1e-3,z+1e-3)),BooleanOp.AND);
            sb.append(s?'1':'0');}
        System.out.println("CELLS "+sb);
    }
}

```

::::
:::::

::: details ShapeExperiment 输出

```text {6,7}
cauldron X coords: [21.0, 21.125, 21.25, 21.375, 21.5, 21.625, 21.75, 21.875, 22.0]
== 1. 收集碰撞箱：物品的运动包围盒伸入炼药锅西壁，joinIsNotEmpty(炼药锅, 运动包围盒, AND)
  嵌入深度=0.0      相交=false   （完整方块用的 AABB.intersects: false）
  嵌入深度=5.0E-8   相交=false   （完整方块用的 AABB.intersects: true）
  嵌入深度=9.9E-8   相交=false   （完整方块用的 AABB.intersects: true）
  嵌入深度=1.0E-7   相交=false   （完整方块用的 AABB.intersects: true）
  嵌入深度=1.01E-7  相交=true   （完整方块用的 AABB.intersects: true）
  嵌入深度=1.5E-7   相交=true   （完整方块用的 AABB.intersects: true）
  嵌入深度=2.0E-7   相交=true   （完整方块用的 AABB.intersects: true）
== 2. 正面飞向炼药锅西壁：起点距墙 0.1，目标位移 dx = 0.1 + 嵌入深度
  嵌入深度=5.0E-8 收集到炼药锅=false  实际 dx=0.10000005000000001  移动后 maxX-21=5.000e-08
  嵌入深度=2.0E-7 收集到炼药锅=true  实际 dx=0.10000000000000142  移动后 maxX-21=0.000e+00
== 3. x 方向已嵌入后沿 y 下落 0.5：VoxelShape.collide(Y)
  嵌入深度=5.0E-8 目标位移 -0.5，实际位移 -0.50000000000000000
  嵌入深度=2.0E-7 目标位移 -0.5，实际位移 -0.049999999999997160
== 4. 漏斗吸取范围（21 -60 -2）：严格相交
  maxX=21+0.0  被吸取范围覆盖=false
  maxX=21+5.0E-8  被吸取范围覆盖=true
== 5. 卡方块检测 deflate(1E-7)：嵌入深度 5E-8 的碰撞箱内缩后是否仍与炼药锅相交
  false

```

:::

第 3 组嵌入 `2E-7` 时只下落了 `-0.05`，是因为撞上了炼药锅 1/4 高处的内底（`y = -58.75`）。

::: tip 运行方法
将 26.3 的 `minecraft-merged.jar`（位于 Fabric Loom 的 Gradle 缓存）及依赖库（fastutil、guava、gson、authlib、netty-buffer、netty-common、DataFixerUpper、commons-lang3、log4j、slf4j 等）加入 classpath，`javac` 编译后用 `java -Dstdout.encoding=UTF-8` 运行。
:::

---

## 三、烧车场景建模：第 8 tick 嵌入的难度

实际烧车中，车被烧毁后会立刻被漏斗吸走，导致漏斗进入 8 tick 冷却。内容物品若想进入，必须至少在第 8 gt。

### 3.1 物品运动模型：`ItemEntity.tick` 与方块速度系数

要计算烧车后物品的精确轨迹，需要看物品每 tick 的速度更新顺序（`ItemEntity.tick()` 节选，部分中间变量已省略，直接用注释说明其作用）：

::: collapse

* :+ ItemEntity.tick()
```java
public void tick() {
    super.tick();                 // 依次调用 Entity.tick 和 baseTick，其中 updateFluidInteraction() 会检测水并施加一次水流推力
    ...
    Vec3 oldMovement = this.getDeltaMovement();
    if (this.isInWater() && this.getFluidHeight(FluidTags.WATER) > 0.1F) {
        this.setUnderwaterMovement();   // 在水中：水平速度 vx、vz 各乘 0.99F；竖直速度 vy 小于 0.06 时加 5E-4（浮力）
    } else if (this.isInLava() && this.getFluidHeight(FluidTags.LAVA) > 0.1F) {
        this.setUnderLavaMovement();    // 在岩浆中：水平速度各乘 0.95F；竖直速度的处理与水中相同
    } else {
        this.applyGravity();            // 在空气中：受重力影响，竖直速度减 0.04
    }

    // 实体碰撞箱每个面向内缩 1E-7，看缩小后的盒子有没有碰到方块、实体或世界边界（物品真正卡进方块时，靠它把物品往外推）
    this.noPhysics = !this.level().noCollision(this, this.getBoundingBox().deflate(1.0E-7)); // [!code highlight]
    if (this.noPhysics) {
        // 给物品一个朝最近空位的速度
        this.moveTowardsClosestSpace(this.getX(), （盒子中心的 y）, this.getZ());
    }

    if (this.onGround() && (水平速度很小) && (this.tickCount + this.getId()) % 4 != 0) {
      // 常被提到的特性：物品着地且水平速度很小时，每 4 tick 才移动一次
    } else {
        this.move(MoverType.SELF, this.getDeltaMovement());   // 真正的移动和碰撞，见 2.1 节
        float airDrag = this.getAirDrag();                     // 空气阻力系数，物品是 0.98F
        float groundFriction = airDrag;
        if (this.onGround()) {
            groundFriction *= friction;             // 脚下方块的滑度，普通方块默认是 0.6
        }
        this.setDeltaMovement(this.getDeltaMovement().multiply(groundFriction, airDrag, groundFriction));
        ...
    }
    ...
    this.needsSync = this.needsSync | this.updateFluidInteraction();   // 第二次检测水，再施加一次水流推力
    ...
}


```



:::

此外，`Entity.move` 末尾水平速度还会乘以 `getBlockSpeedFactor()`，这是来自下方方块的减速（如灵魂沙）：

::: collapse

* :+ getBlockSpeedFactor()
```java
protected float getBlockSpeedFactor() {
   BlockState state = this.level().getBlockState(this.blockPosition()); // 实体所在格
   float speedFactorHere = state.getBlock().getSpeedFactor();
   if (!state.is(Blocks.WATER) && !state.is(Blocks.BUBBLE_COLUMN)) {
      // 所在格不是水或气泡柱（含水方块不属于水方块），且自身系数为 1 时，取脚下方块的系数
      return speedFactorHere == 1.0 ? 脚下方块.getSpeedFactor() : speedFactorHere;
   }
   return speedFactorHere;
}


```



:::

### 3.2 第 8 tick 嵌入条件

在这套布局中，上方台阶让物品全程泡在水中。水流每 tick 施加两次（`baseTick` 和 `tick` 末尾，每次将周围水流方向累加、归一化后乘以 `0.014`），且只从矿车格流向 `+z` 方向的 `20 -59 -1`，因此 **x 方向无水流也无碰撞**。

每 tick 速度仅在移动前乘 `0.99F`（`0.9900000095367432`）、移动后乘 `0.98F`（`0.9800000190734863`）。设出生速度为 $v_x$，第 $k$ 次移动位移为 $v_x \times 0.99\text{F}^k \times 0.98\text{F}^{k-1}$，8 次移动总位移为 $A \times v_x$，其中：

> $$A = \sum_{k=1}^{8} 0.99\text{F}^k \times 0.98\text{F}^{k-1} = 7.141386848647717$$
> 
> 
> 8 tick 中位移系数的和，其中第 $k$ 次移动前乘过 $k$ 次水中阻力 `0.99F`，移动后乘过 $k-1$ 次空气阻力 `0.98F`，8 tick 的总位移为 $A \times v_x$。{style="text-align: center; font-size: 0.9em;"}

设出生点为 $x_0$，第 8 tick 嵌入炼药锅西壁要求：

> $$\text{maxX} = x_0 + 0.125 + A \times v_x \in (21,\ 21 + 10^{-7}]$$
> 
> 
> 其中 `0.125` 为物品半宽，即第 8 tick 东边界 $\text{maxX}$ 必须严格超过西壁 `21`，且嵌入深度不超过容差上限 `1E-7`。{style="text-align: center; font-size: 0.9em;"}

移项解出初速度 $v_x$ 的条件：

> $$v_x \in \left( \frac{20.875 - x_0}{A},\ \frac{20.875 + 10^{-7} - x_0}{A} \right] \approx 2.92310169 - 0.14002882 \times x_0$$
> 
> 
> 由上式移项并除以 $A$ 得到（$21 - 0.125 = 20.875$），允许的 $v_x$ 窗口宽度仅为 $10^{-7} / A \approx 1.4 \times 10^{-8}$。{style="text-align: center; font-size: 0.9em;"}

![x 轴逐 tick 轨迹](media/item-embed/tick8-x.svg)

第 4.1 节未代入上述公式，直接跑原版碰撞代码扫出了 537 个窗口，线性拟合得到 `vx = 2.923101701731 − 0.140028823700 × x₀`（残差 `1.8E-15`）。斜率与 $-1/A$ 一致，截距相差的 `7E-9` 即窗口中心（嵌入深度约 `5E-8`）除以 $A$，与前面“全程泡水、x 方向不受水流影响”的推导一致。

z 方向同样有硬性限制。水流每 tick 推两次（每次 `0.014`），8 tick 累计把物品往 `+z` 推了 $F = 0.83156$ 格。物品只要有一点擦过 `z = -1`（南边界 `maxZ > -1`），飞到 `x = 21` 时就会先撞上 `21 -59 -1` 的屏障，碰不到炼药锅西壁。扣除 `0.125` 的半宽，第 8 tick 物品中心必须满足 $z \le -1.125$：

> $$z_0 + 7.1414 \times v_{z0} + 0.83156 \le -1.125 \implies z_0 + 7.1414 \times v_{z0} \le -1.95656$$
> 
> 
> 其中 $7.1414$ 为前文系数 $A$ 的近似值，$0.83156$ 为 8 tick 水流累计位移，移项即可得到初速度 $v_{z0}$ 的上限。{style="text-align: center; font-size: 0.9em;"}

前面扫出的 537 个窗口中，$z_0 + 7.1414 \times v_{z0}$ 最大为 `-1.95669`，略低于这一上限。

![z 轴位置约束](media/item-embed/tick8-z.svg)

### 3.3 矿车掉落与 48 位 LCG 随机数

**掉落顺序**：矿车被破坏时依次调用 `VehicleEntity.destroy` → `kill` → `AbstractMinecartContainer.remove(KILLED)`，先由 `Containers.dropContents` 逐格掉出内容物，再用 `spawnAtLocation` 掉出矿车本身。因此内容物先于矿车生成。

**位置与初速度**：

::: details Containers.dropItemStack

```java
// Containers.dropItemStack（26.3）
public static void dropItemStack(final Level level, final double x, final double y, final double z, final ItemStack itemStack) {
    double size = EntityTypes.ITEM.getWidth();      // 物品宽 0.25
    double centerRange = 1.0 - size;                // 出生点可偏移的范围 0.75
    double halfSize = size / 2.0;                   // 物品半宽 0.125
    RandomSource random = level.getRandom();        // 世界随机数（LegacyRandomSource），与世界种子无关
    // 出生点：所在格的整数坐标 + 随机偏移。只和矿车在哪一格有关，和矿车的精确位置无关
    double xo = Math.floor(x) + random.nextDouble() * centerRange + halfSize;   // 取值范围 [所在格 x + 0.125, 所在格 x + 0.875)
    double yo = Math.floor(y) + random.nextDouble() * centerRange;              // 取值范围 [所在格 y, 所在格 y + 0.75)
    double zo = Math.floor(z) + random.nextDouble() * centerRange + halfSize;
    while (!itemStack.isEmpty()) {
        // 每个物品实体从这一格的物品堆中取走 10 到 30 个
        ItemEntity entity = new ItemEntity(level, xo, yo, zo, itemStack.split(random.nextInt(21) + 10));
        // 初速度三个分量都是三角分布：均值依次是 0、0.2、0，半宽都是 0.11485000171139836
        entity.setDeltaMovement(
            random.triangle(0.0, 0.11485000171139836),
            random.triangle(0.2, 0.11485000171139836),
            random.triangle(0.0, 0.11485000171139836));
        level.addFreshEntity(entity);
    }
}

// RandomSource
default double triangle(final double mean, final double spread) {
    return mean + spread * (this.nextDouble() - this.nextDouble());
}


```

:::

::: warning 注意
`dropContents` 对每个格子都会调用 `dropItemStack`，空格子也会先抽 3 个 `double` 才发现为空，因此前面的空格子数量会影响第一个非空格子用到的随机数。一次非空掉落按顺序消耗：3 个 `nextDouble`（出生点）→ 1 个 `nextInt(21)`（数量）→ 6 个 `nextDouble`（三个 `triangle` 初速度）。
:::

![单次掉落的 next(bits) 调用次数](media/item-embed/lcg-drop.svg)

**48 位线性同余（`LegacyRandomSource`）**：

::: details LegacyRandomSource 与 BitRandomSource

```java
// LegacyRandomSource.next：48 位 LCG，和 java.util.Random 相同
public int next(final int bits) {
    long oldSeed = this.seed.get();
    long newSeed = oldSeed * 25214903917L + 11L & 281474976710655L;   // 即新状态 = 旧状态 × 0x5DEECE66D + 0xB，再对 2^48 取模
    ...
    return (int)(newSeed >> 48 - bits);
}

// setSeed(s)：内部状态 = (s ^ 0x5DEECE66D) & (2^48 − 1)

// BitRandomSource.nextDouble —— 下面是 26.3 字节码的真实含义
default double nextDouble() {
    int upper = this.next(26);
    int lower = this.next(27);
    long combined = ((long)upper << 27) + lower;      // 拼成一个 53 位整数
    return combined * 0x1.0p-53;                      // 先转 double，再乘 double 的 2^-53 // [!code highlight]
}


```

:::

---

## 四、模组复现

我们写了一个 Fabric 模组来计算并复现这些事件。所有物理都由原版代码执行，模组只负责给物品设初值、读取结果。

本章说明模组怎样找到“爆破点种子”。爆破点种子指矿车掉落内容物时，第一个非空格子开始取随机数之前，世界随机数的 48 位内部状态（见 3.3 节）。把这个状态写进世界随机数再烧掉矿车，内容物就会按预定轨迹嵌入炼药锅，并被下方漏斗吸走。

### 4.1 总体思路

难点在于窗口太窄。3.2 节算出 $v_x$ 窗口宽约 `1.4E-8`，而 $v_x$ 的取值范围是 ±`0.115`。随机取一个状态，落进窗口的概率不到千万分之一。每取一个状态都跑一遍 8 tick 的原版物理，速度跟不上。所以模组分三步：

::: steps

1. 扫描窗口（`scan` 命令，4.3 节）

   用普通随机数抽几百个掉落样本。每个样本固定五个量，只改一个速度分量，用二分把这个分量的嵌入窗口解出来。

2. 拟合初筛模型（`seeds` 命令的前半，4.4 节）

   扫描得到的窗口有规律：窗口中心几乎由其余五个量决定。模组为这些窗口拟合一个分段线性模型，用来预测窗口在哪里。

3. 抽取状态并验证（`seeds` 命令的后半，4.5 节）

   大量随机抽取 48 位状态，按游戏的顺序算出出生点和初速度。只有落在预测窗口附近的状态，才交给探针跑原版物理确认。
:::

![搜种子的流程](media/item-embed/seed-flow.svg)

用到的命令如下。末尾可选的“种子”参数只决定模组自己抽样的顺序，用来重现某一次扫描或搜索，与世界随机数无关。

| 命令 | 作用 |
| --- | --- |
| `/voxelalign target add <坐标>` | 可选。把一个方块加入目标列表。目标是漏斗时，只要“仅因嵌入被它吸走”的结果；目标是其他方块时，只要嵌进这个方块的结果 |
| `/voxelalign scan contents <格子> [样本数] [tick 数] [exact] [种子]` | 扫描在这一格掉落内容物时的嵌入窗口。默认 400 个样本、8 tick。加 `exact` 只找恰好在第 $k$ tick 的嵌入（$k$ 为 tick 数），不加则找第 1 到第 $k$ tick |
| `/voxelalign seeds [命中数] [秒数] [种子]` | 用上一次扫描的窗口拟合初筛模型，然后抽取状态。默认找到 20 个命中或满 300 秒停止 |
| `/voxelalign arm <编号>` | 把一个搜到的状态预设给下一次真实掉落（4.6 节） |

`scan` 还有 `dispense`（发射器、投掷器）和 `item`（实体掉落，例如矿车物品本身）两种，原理相同。本文只用 `contents`。

### 4.2 探针与嵌入判定

#### 1. 探针（`ProbeItem`）

每次模拟，模组都新建一个探针。探针是一个从不加入世界的 `ItemEntity`，直接调用原版 `tick()`。声音、游戏事件、摔落、传送门、水花这些会影响世界的副作用都被关掉。

::: details ProbeItem

```java
// 一个从不加入世界的 ItemEntity。它直接运行原版 tick()，且关掉了所有会影响世界的副作用
final class ProbeItem extends ItemEntity {
    ProbeItem(final Level level, final Vec3 pos, final Vec3 motion, final int id) {
        super(level, pos.x, pos.y, pos.z, new ItemStack(Items.STONE), motion.x, motion.y, motion.z);
        this.setNeverPickUp();
        this.setId(id);
    }
    @Override protected void checkFallDamage(...) { }
    @Override protected void doWaterSplashEffect() { }
    @Override public void gameEvent(...) { }
    @Override public void playSound(...) { }
    @Override protected void handlePortal() { }
}


```

:::

#### 2. 每 tick 判定（`Sim.classify`）

探针每走一个 tick，模组就把物品碰撞箱和周围每个方块的碰撞箱逐一比较，算出三个轴上的重叠量。重叠量最小的那个轴叫接触轴，这个最小重叠量就是嵌入深度。结果分五类：

| 结果 | 条件 |
| --- | --- |
| `EMBED`（嵌入） | 三个轴都有重叠，嵌入深度不超过 `1E-7` |
| `INSIDE`（卡进） | 三个轴都有重叠，嵌入深度超过 `1E-7` |
| `TOUCH`（贴面） | 指定方向上重叠为 0，另外两个轴的重叠都超过 `1E-7` |
| `GONE`（消失） | 物品被移除 |
| `NONE`（无事） | 跑满 $k$ tick，以上都没发生 |

一出现 `EMBED`、`INSIDE` 或 `TOUCH`，模拟就停下。为了排除浮点误差，重叠量不超过 `1E-12` 时当作 0（坐标很大时改用坐标的 8 个最小精度单位）。

::: details Sim.classify（节选）

```java
double ox = Math.min(bb.maxX, b.maxX) - Math.max(bb.minX, b.minX);
double oy = Math.min(bb.maxY, b.maxY) - Math.max(bb.minY, b.minY);
double oz = Math.min(bb.maxZ, b.maxZ) - Math.max(bb.minZ, b.minZ);
if (ox > eps && oy > eps && oz > eps) {                // 三个轴都重叠，eps 用来排除浮点误差
    double depth = Math.min(ox, Math.min(oy, oz));     // 嵌入深度取三个轴中重叠最浅的一个
    if (depth > 1.0E-7) {
        // 超过容差：卡进方块（INSIDE）
    } else {
        // 不超过容差：本文研究的嵌入（EMBED）
    }
}


```

:::

#### 3. 实体 ID

物品着地且水平速度很小时，只在 `(tickCount + 实体 ID) % 4 == 0` 的 tick 移动（见 3.1 节）。真实掉落物的实体 ID 事先无法知道。模拟一旦走到这个判断，模组就把实体 ID 除以 4 余 0、1、2、3 的情况各跑一遍，记下哪几种余数会嵌入。

### 4.3 扫描窗口

窗口只有 `1.4E-8` 宽，随机试速度几乎不可能碰上。扫描换一个思路：先抽一个样本，固定其中五个量，只改一个速度分量，把这个分量的嵌入窗口直接解出来。

样本的分布与 3.3 节相同：出生点在格内均匀分布，三个初速度服从三角分布。出生时就卡在方块里的样本直接跳过。对每个样本，$v_x$、$v_y$、$v_z$ 各做一次，每个分量从均值往上、往下各找一次。改哪个分量，找的就是哪个轴上的嵌入。改 $v_x$ 找的是 x 轴上的嵌入，例如嵌进炼药锅西壁；改 $v_z$ 找的是 z 轴上的嵌入。正面飞入和侧向滑入都在其中。

下面以附录中状态 `69599930537515` 的掉落为例（出生 x = `20.6690`），看模组怎样求它第 8 tick 的 $v_x$ 窗口：

![求一个样本的 vx 窗口](media/item-embed/window-search.svg)

#### 1. 二分找出碰到墙的分界

“第 8 tick 嵌入”本身没法二分，因为窗口两边都是“没嵌入”。模组换一个判据：到第 8 tick 为止，物品有没有碰到方块。贴面、嵌入、卡进都算碰到。$v_x$ 越大，物品飞得越远，所以这个判据在窗口附近只翻转一次：$v_x$ 小于某个值时没碰到，大于这个值时碰到了。这个分界值记作 $t$。

模组先用上限 $v_x = 0.11485$ 跑一次，确认会碰到。然后在均值 0 和上限之间二分 46 次。每一步都用探针重跑 8 tick 原版物理。46 次后区间缩小到 $0.115 \div 2^{46} \approx 1.6 \times 10^{-15}$，远小于窗口宽度。图中 1 到 6 号点是前 6 次二分的位置，本例 $t = 0.0288456007$。

判断“碰到”时只认一个方向的贴面。模组对 x、y、z 三个方向各做一遍，可以找到物品先在不同方向贴上方块时的分界。

#### 2. 从分界往外找窗口

刚过 $t$ 时，物品只是贴着墙面，重叠不到 `1E-12`，算作贴面。再往外，重叠在 `1E-12` 到 `1E-7` 之间，这一段就是嵌入窗口。更往外，重叠超过 `1E-7`，碰撞代码会把物品挡在墙外。

模组从 $t$ 出发往外试。第一步离 $t$ 为 `1E-14`，之后每步距离乘 4，直到某一步嵌入。本例前 3 步还是贴面，第 4 步（离 $t$ 约 `6.4E-13`）嵌入。接着在最后一个没嵌入的点和第一个嵌入的点之间二分 44 次，得到窗口下沿 lo。

然后继续每步乘 4 往外走，直到不再嵌入。本例在离 $t$ 约 `4.2E-8` 处被挡住。再在最后一个嵌入的点和这个点之间二分 44 次，得到窗口上沿 hi。本例窗口从离 $t$ 约 `2.8E-13` 到 `1.4E-8`，宽约 `1.4E-8`，与 3.2 节的推算一致。

#### 3. 其他 tick 与记录

不加 `exact` 时，模组从第 $k$ tick 往前，对每一个 tick 重复上面两步，直到上限速度时最早碰到的那一 tick。每个 tick 都可能有自己的窗口。加 `exact` 只做第 $k$ tick。与已找到的窗口重叠的窗口只记一次。最后用窗口中点再跑一遍，确认确实在这一 tick、在所改的轴上嵌入，才记录下来。

每个窗口记录：第几 tick、嵌进哪个方块的哪个面、嵌入深度、窗口上下沿、出生点、窗口中点对应的初速度，以及哪些漏斗会吸走它。判断是否“仅因嵌入被吸”时，模组把物品碰撞箱沿接触轴退回嵌入深度再多退 `1E-9`。退回后漏斗吸不到，就说明物品只因嵌入才被吸走。

#### 4. 概率估计

每个窗口给出一个概率：

> $$p = f(\text{窗口中点}) \times (hi - lo) \div N \times \frac{m}{4}$$
>
>
> 其中 $f$ 为所改速度分量的概率密度（三角分布），$N$ 为样本数，$m$ 为四种实体 ID 余数中会嵌入的个数。{style="text-align: center; font-size: 0.9em;"}

所改的分量用“概率密度 × 窗口宽度”直接算出落进窗口的概率，其余五个量靠样本平均。所有窗口的 $p$ 相加，就是单个掉落物在 $k$ tick 内嵌入的概率估计。结果按 tick 列出，同时单独列出仅因嵌入被吸的概率。

### 4.4 初筛模型

#### 1. 为什么能初筛

3.2 节已经推出：x 方向全程泡水、没有碰撞时，第 8 tick 的 $v_x$ 窗口中心是出生 x 的一次函数。扫描找到的 537 个窗口拟合出

> $$\text{窗口中心} = 2.923101701731 - 0.140028823700 \times x_0$$
>
>
> 其中 $x_0$ 为出生 x，残差只有 `1.8E-15`。{style="text-align: center; font-size: 0.9em;"}

所以抽到一个状态后，可以先用其余五个量预测窗口中心，再看实际的速度分量离预测有多远。离得远就直接丢弃，不必模拟。这一步只要几十次乘加，比跑 8 tick 物理快得多。

![初筛：出生 x 决定窗口中心](media/item-embed/filter-band.svg)

左图的灰点是 400 个随机状态按游戏顺序算出的出生 x 和 $v_x$。绿线是窗口中心，只有落在绿线附近窄带里的状态才可能命中。红点是附录中的状态 `69599930537515`。窄带在图中已经放大，实际宽度要看右图：嵌入窗口宽 `1.4E-8`，模组接受的容差带是预测值上下各 `4.2E-8`。

#### 2. 分组

扫描窗口按“接触轴、tick、嵌进的方块、面”分组。同一组的窗口来自同一种嵌入方式，规律一致，可以用一个模型描述。少于 12 个窗口的组无法可靠拟合，直接放弃。

#### 3. 模型树

有些组的规律不是一条直线。例如物品途中擦过别的方块时，窗口中心会随某个量拐弯。所以模组为每组拟合一棵模型树：把输入空间切成几块，每块各用一条直线。

![模型树（示意）](media/item-embed/model-tree.svg)

建树的步骤：

::: steps

1. 用组内全部窗口做一次最小二乘线性拟合。输入是其余五个量，输出是窗口中心。

2. 尝试把这些窗口按某个输入量切成两半。五个输入量各试 15 个切点，切点取该量的 1/16、2/16、…、15/16 分位数，每半至少留 12 个窗口。两半各自拟合一条直线，算残差平方和。

3. 如果最好的切法能把残差平方和降到不切时的 70% 以下，就切开，对两半重复第 1 到 3 步。否则不再切，这一块成为一个叶子。

4. 树的深度不超过 $\log_2(\text{窗口数} \div 24)$，并限制在 1 到 8 之间。
:::

每个叶子保存三样东西：

* 一条直线：五个输入量的线性组合，用来预测窗口中心。
* 输入范围：叶子里各输入量的最小值到最大值，两端各放宽 5%。超出范围的状态不接受。
* 容差：取“窗口宽度中位数的 3 倍”和“预测误差 90 分位数的 1.5 倍”中较大的一个。

一个状态先按树走到某个叶子。输入在范围内、速度分量离预测值不超过容差，才算通过。

#### 4. 精度与覆盖率

叶子的精度定义为“窗口宽度中位数 ÷ (2 × 容差)”，大致等于通过这个叶子的状态里真正命中的比例。前面 x 方向的例子里，预测误差可以忽略，容差是窗口宽度的 3 倍，所以精度约为 1/6。精度低于 `1E-3` 的叶子说明这里的规律很难预测。放进来只会让大量无用状态去跑模拟，所以不使用。

模组还会用拟合好的模型检查扫描窗口本身，统计每个 tick 有多少概率（按 4.3 节的 $p$ 加权）能通过初筛，这就是覆盖率。开始搜种子时，把鼠标悬停在“初筛”上可以看到。被放弃的小组和低精度叶子不在覆盖范围内，搜种子时找不到这些嵌入方式。

### 4.5 抽取状态并验证

48 位状态共 $2^{48} \approx 2.8 \times 10^{14}$ 个。模组不按顺序枚举，而是随机抽取：

::: steps

1. 工作线程数为 CPU 核心数减 2。每个线程用自己的随机数源，每批抽 4096 个 48 位状态。

2. 对每个状态，`Lcg` 类按游戏的顺序算出 6 个量：3 个 `nextDouble` 算出生点，1 个 `nextInt(21)` 算数量，6 个 `nextDouble` 算三个初速度（见 3.3 节）。`Lcg` 逐位复刻 `LegacyRandomSource`，算出的值与游戏完全相同，附录有逐步对照。

3. 用各组模型依次检查，通过任意一组就成为候选。初筛通过率约 `7E-6`。

4. 候选交给探针跑原版物理，最多跑 $k$ tick。结果为嵌入才算命中。加了 `exact` 时，还要恰好在第 $k$ tick；设了目标时，还要落在目标上。

5. 命中交回主线程复核（见下文）。

6. 找够命中数或超时就停止。结果按“仅因嵌入被吸”优先排序，写入 CSV。
:::

结果里还会给出命中率下限，即“命中数 ÷ 抽取的状态数”。初筛只认扫描找到过的嵌入方式，漏掉的部分不计入，所以真实概率不会比它低。

#### 多线程与复核

26.3 中，非主线程调用 `ServerChunkCache.getChunk` 会把调用交回主线程等待，工作线程没法直接读方块。所以开始前，主线程先把附近区块的引用收进快照（`Snapshot`），范围为出生点周围 $4 + 0.6 \times k$ 格。几个 Mixin 只在持有快照的线程上生效：读区块时改读快照，查询实体时返回空列表，新实体的 ID 固定为 4，不占用真实的实体 ID。工作线程仍然运行原版 `ItemEntity.tick()`。

快照可能与真实世界不一致，所以有两道检查：

* 自检：开始前取 96 组随机初值，主线程在真实世界、工作线程在快照里各跑一遍，逐 tick 比较位置、速度、着地、在水中和碰撞状态。全部逐位相同才启用多线程。否则改用主线程模拟，并报告第一处差异。
* 复核：工作线程的每个命中都在主线程的真实世界里重跑一次。tick、方块、轴、嵌入深度有一位不同，就丢弃这个命中。快照出错最多漏掉命中，不会造出假命中。

扫描阶段同样使用快照、自检和复核。

### 4.6 用种子复现

`/voxelalign arm <编号>` 记下搜到的状态。下一次真实容器掉落时，模组在 `Containers.dropItemStack` 开头，对第一个非空格子执行一次：

```java
random.setSeed(state ^ 0x5DEECE66D);   // setSeed 内部会再异或一次 0x5DEECE66D，内部状态因此正好等于 state
```

之后的出生点、数量和初速度全部由原版代码照常抽取。模组只追踪生成的物品，报告它在第几次移动后嵌入、嵌入多深、有没有被漏斗吸走，并与预测比较。也可以用 `/voxelalign arm seed <状态>` 直接输入一个状态，掉落类型沿用最近一次 `scan`。

---

## 五、附录

以下展示 4.5 节搜到的两个状态的随机数输出，它们会在容器的第一格物品栏掉落时，制造能够触发嵌入的物品。

::: details 69599930537515：逐步随机数

| 步 | 调用后的内部状态 | 调用 | 输出 |
| --- | --- | --- | --- |
| 0 | 69599930537515 | 注入 |  |
| 1 | 204164087140954 | next(26) | 48676511 |
| 2 | 91066761309277 | next(27) | 43424015 |
| 3 | 57662093308324 | next(26) | 13747714 |
| 4 | 280406049094367 | next(27) | 133708023 |
| 5 | 34901481827070 | next(26) | 8321161 |
| 6 | 164671785239089 | next(27) | 78521626 |
| 7 | 8244959540456 | next(31) | 62904049 |
| 8 | 244381295851219 | next(26) | 58265041 |
| 9 | 163314883684834 | next(27) | 77874605 |
| 10 | 173686329745733 | next(26) | 41410047 |
| 11 | 235802178136172 | next(27) | 112439240 |
| 12 | 181990363545095 | next(26) | 43389883 |
| 13 | 176512336081670 | next(27) | 84167640 |
| 14 | 129607051255193 | next(26) | 30900729 |
| 15 | 126196120555568 | next(27) | 60174999 |
| 16 | 1363836798075 | next(26) | 325164 |
| 17 | 226764798716522 | next(27) | 108129882 |
| 18 | 244318515137325 | next(26) | 58250073 |
| 19 | 134158201892916 | next(27) | 63971615 |

| 数值 | 用到的步 | 计算 | 结果 | 游戏实际 | 一致 |
| --- | --- | --- | --- | --- | --- |
| 出生 x | 1–2 | 20 + d × 0.75 + 0.125，d = 0.7253365415861327 | 20.6690024061896 | 20.6690024061896 | ✔ |
| 出生 y | 3–4 | -59 + d × 0.75，d = 0.2048569172054887 | -58.84635731209588 | -58.84635731209588 | ✔ |
| 出生 z | 5–6 | -2 + d × 0.75 + 0.125，d = 0.12399497009861027 | -1.7820037724260422 | -1.7820037724260422 | ✔ |
| 数量 | 7 | nextInt(21) + 10，nextInt = 19 | 29 | 29 | ✔ |
| 初速 x | 8–11 | 0 + 0.11485000171139836 × (d₁ − d₂)，d₁ = 0.8682167765529606，d₂ = 0.6170577978750709 | 0.0288456091309887 | 0.0288456091309887 | ✔ |
| 初速 y | 12–15 | 0.2 + 0.11485000171139836 × (d₁ − d₂)，d₁ = 0.6465596501096753，d₂ = 0.46045675051716983 | 0.22137391833669545 | 0.22137391833669545 | ✔ |
| 初速 z | 16–19 | 0 + 0.11485000171139836 × (d₁ − d₂)，d₁ = 0.004845333183264744，d₂ = 0.8679937344286691 | -0.09913259536022545 | -0.09913259536022545 | ✔ |

:::

::: details 80396663980553：逐步随机数

| 步 | 调用后的内部状态 | 调用 | 输出 |
| --- | --- | --- | --- |
| 0 | 80396663980553 | 注入 |  |
| 1 | 280075308495840 | next(26) | 66775157 |
| 2 | 22971135825515 | next(27) | 10953491 |
| 3 | 5979758767514 | next(26) | 1425685 |
| 4 | 203892771735197 | next(27) | 97223649 |
| 5 | 91759382765284 | next(26) | 21877141 |
| 6 | 64590807301919 | next(27) | 30799296 |
| 7 | 234162546637374 | next(31) | 1786518452 |
| 8 | 175839465750641 | next(26) | 41923395 |
| 9 | 157757847598632 | next(27) | 75224803 |
| 10 | 174559548751635 | next(26) | 41618239 |
| 11 | 87007896988962 | next(27) | 41488598 |
| 12 | 180284755248005 | next(26) | 42983235 |
| 13 | 280780591627692 | next(27) | 133886619 |
| 14 | 258900639746631 | next(26) | 61726722 |
| 15 | 96478271253062 | next(27) | 46004424 |
| 16 | 63072751510489 | next(26) | 15037715 |
| 17 | 243429320423792 | next(27) | 116076145 |
| 18 | 226075771917499 | next(26) | 53900664 |
| 19 | 3230452258218 | next(27) | 1540399 |

| 数值 | 用到的步 | 计算 | 结果 | 游戏实际 | 一致 |
| --- | --- | --- | --- | --- | --- |
| 出生 x | 1–2 | 20 + d × 0.75 + 0.125，d = 0.9950273794175665 | 20.871270534563173 | 20.871270534563173 | ✔ |
| 出生 y | 3–4 | -59 + d × 0.75，d = 0.02124437279064406 | -58.984066720407014 | -58.984066720407014 | ✔ |
| 出生 z | 5–6 | -2 + d × 0.75 + 0.125，d = 0.32599480792094226 | -1.6305038940592933 | -1.6305038940592933 | ✔ |
| 数量 | 7 | nextInt(21) + 10，nextInt = 5 | 15 | — | — |
| 初速 x | 8–11 | 0 + 0.11485000171139836 × (d₁ − d₂)，d₁ = 0.6247072750399777，d₂ = 0.6201600925492368 | 0.0005222439168436366 | 0.0005222439168436366 | ✔ |
| 初速 y | 12–15 | 0.2 + 0.11485000171139836 × (d₁ − d₂)，d₁ = 0.6405001282324351，d₂ = 0.9197998395973395 | 0.16792242767174767 | 0.16792242767174767 | ✔ |
| 初速 z | 16–19 | 0 + 0.11485000171139836 × (d₁ − d₂)，d₁ = 0.2240794280891817，d₂ = 0.80318248289044 | -0.06650998683500055 | -0.06650998683500055 | ✔ |

:::
