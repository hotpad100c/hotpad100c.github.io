---
title: 高版本的人工更新栈
date: 2026-11-21
permalink: /posts/CollectingNeighborUpdater/
tags: [TMC, Redstone, BlockUpdate]
---

## TL;DR

> 从 `22w12a` 开始，`Level` 中的 NC 更新和 PP 更新改由 `CollectingNeighborUpdater` 调度。这导致在更新处理过程中嵌套发出的更新不再立即执行，而是先收集起来，再由循环配合堆上的 `ArrayDeque` 依次执行。
>
> 这套改动消除了长更新链导致的 `StackOverflowError`，更新顺序也和旧版本完全一致。但制造了副作用：处理方法里排在「发出更新」之后的代码现在会提前到子更新之前执行。例如，[这个例子里](https://www.bilibili.com/opus/1146253404698312726)，含水活板门被红石激活时，两个水源的计划刻顺序因此反转，而玩家手动右键开关时走的是最外层调用，顺序不会改变。
> 同时，更新的因果关系难以再从栈中追溯；更新调度机制引入了更新条目的新概念，并且有了较大的底层改变。

---

## 两种调用栈

我们在[方块更新分析](https://www.techmc.wiki/zh/articles/block-update/continuous-updates)里，习惯把一串连锁更新画成一棵树：一个方块发出更新，邻居收到后改变自身状态，再继续向它的邻居发出更新……

在 `22w11a` 及以前（也就是 `22w12a` 之前），这棵树不只是方便理解的示意图，它基本就是 Java 调用栈真实的模样。
邻居每收到一次更新，调用栈上就多压一层方法帧。比如，破坏地狱门的一块黑曜石，传送门方块连带着碎掉时，调用栈也会跟着一路加深，直到最后一个门方块处理完，才逐层退回来。

换成 `22w12a` 及以后的版本，再破坏同一块黑曜石，结果看起来和以前完全一样。但如果你此时看一眼 Java 调用栈，会发现它不会再跟着连锁深度往上叠了。

为了简化，下图用一棵只有 7 个节点的小树示意两者的区别：`R` 发出 `A`、`B`，`A` 发出 `A1`、`A2`，`A1` 发出 `A1a`，`B` 发出 `B1`。

![递归的更新树与摊平后的更新列](media/collecting-neighbor-updater/tree-vs-flat.svg)

原本层层嵌套的更新树，被摊平成了平铺的一列。方块在处理过程中发出新更新时，新更新不会立刻执行，而是插到列表里那些「之前发出、还没执行」的更新前面；之后更新器再从上往下逐个取出来执行。

下面是执行列表变化的过程可视化：

![每一步之后的待执行列表](media/collecting-neighbor-updater/insert-before.svg)

可以看到，第 2 步执行 `A` 时发出的 `A1`、`A2`，被排到了第 1 步发出的 `B` 前面。

仔细对照两边的执行顺序，你会发现它们其实**完全相同**。既然谁先被更新、谁后被更新全都没变，那这个改动对游戏行为是不是就毫无影响了呢？

## 反转的计划刻

并不尽然。来看看 `TrapDoorBlock.java` 中活板门的 `neighborChanged`：

```java
@Override
protected void neighborChanged(
    BlockState state, final Level level, final BlockPos pos, final Block block, final @Nullable Orientation orientation, final boolean movedByPiston
) {
    if (!level.isClientSide()) {
        boolean signal = level.hasNeighborSignal(pos);
        if (signal != state.getValue(POWERED)) {
            if (state.getValue(OPEN) != signal) {
                state = state.setValue(OPEN, signal);
                this.playSound(null, level, pos, signal);
            }

            level.setBlock(pos, state.setValue(POWERED, signal), 2); // [!code focus]
            if (state.getValue(WATERLOGGED)) { // [!code focus]
                level.scheduleTick(pos, Fluids.WATER, Fluids.WATER.getTickDelay(level)); // [!code focus]
            } // [!code focus]
        }
    }
}
```

* `level.setBlock(pos, …, 2)`
  修改活板门自身的状态。标志 `2` 不会触发 NC 更新，但仍然会对周围方块发出 PP 更新（即形状更新，ShapeUpdate）。
* `level.scheduleTick(pos, Fluids.WATER, …)`
  如果活板门含水，就给门里的水添加一个计划刻。

再看相邻的水源。它在收到 PP 更新时，会在 `LiquidBlock.updateShape` 里给自己添加计划刻：

```java
if (state.getFluidState().isSource() || neighbourState.getFluidState().isSource()) {
    ticks.scheduleTick(pos, state.getFluidState().getType(), this.fluid.getTickDelay(level));
}
```

现在，把一个含水活板门和一个水源相邻放置，用红石信号激活活板门：

![含水活板门被红石激活时，两个计划刻的添加顺序](media/collecting-neighbor-updater/trapdoor.svg)

在 `22w12a` 之前，`setBlock` 触发的 PP 更新是当场执行的，所以相邻的水源先添加计划刻；
到了新版本，这条 PP 更新只是先放进更新器里排队，要等活板门的 `neighborChanged` 返回后才会执行，结果门里的水反而抢先了一步。==两处水的执行顺序因此反转了=={.important}。

有意思的是，如果你直接用手右键打开同一个活板门(假设活板门在BUD状态下)，顺序**不会**反转。手动开关走的是 `toggle`：

```java
private void toggle(final BlockState state, final Level level, final BlockPos pos, final @Nullable Player player) {
    BlockState updated = state.cycle(OPEN);
    level.setBlock(pos, updated, 2);
    if (updated.getValue(WATERLOGGED)) {
        level.scheduleTick(pos, Fluids.WATER, Fluids.WATER.getTickDelay(level));
    }

    this.playSound(player, level, pos, updated.getValue(OPEN));
}
```

逻辑几乎和 `neighborChanged` 一模一样，唯一的区别在于它是被谁调用的。至于为什么会这样，下文会说明。

## 为什么要改？

在看新调度之前，我们先回到旧版本，看看 Mojang 为什么要动这块逻辑。

以下两段 `1.18.2` 的代码。在 `1.18.2` 中，`Level.setBlock` 即使在标志为 `2` 时，也会直接调用 `updateNeighbourShapes`：

```java
if ((flags & 16) == 0 && recursionLeft > 0) {// [!code focus]
    int i = flags & -34;
    blockState.updateIndirectNeighbourShapes(this, pos, i, recursionLeft - 1);
    state.updateNeighbourShapes(this, pos, i, recursionLeft - 1);// [!code focus]
    state.updateIndirectNeighbourShapes(this, pos, i, recursionLeft - 1);
}
```

而 `updateNeighbourShapes` 会直接遍历周围六个方向，逐个调用邻居的 `updateShape`：

```java
for (Direction direction : BlockBehaviour.UPDATE_SHAPE_ORDER) {
    mutableBlockPos.setWithOffset(pos, direction);
    BlockState neighbor = level.getBlockState(mutableBlockPos);
    BlockState updated = neighbor.updateShape(// [!code focus]
        direction.getOpposite(), this.asState(), level, mutableBlockPos, pos// [!code focus]
    );// [!code focus]
    Block.updateOrDestroy(neighbor, updated, level, mutableBlockPos, flag, recursionLeft);
}
```

NC 更新也是同样的机制：一个方块发出更新，其实就是直接调用邻居的处理方法；邻居在处理时再发出更新，就继续往下调下一个邻居。整条更新链本质上就是一条层层嵌套的 Java 方法调用链，**栈的深度随着更新链的长度增加**。

但 Java 的调用栈空间是有限的。一旦更新链长到把栈塞满，就会抛出 `StackOverflowError`。大家熟悉的**栈溢出更新抑制**正是利用了这一点。

![22w12a 之前更新链与调用栈一同加深，直到栈溢出](media/collecting-neighbor-updater/stack-overflow.svg)

为了解决栈溢出的问题，Mojang 在 `22w12a`（`1.19` 的开发快照）中重写了方块更新的调度方式。

## Mojang改了什么？

核心改动其实很直接：

> 在一次更新的处理过程中**嵌套**发出的更新，==不再立即递归执行=={.important}，而是==先收集起来，再交给一个循环依次执行=={.important}。

在新版本中，`Level` 持有一个 `CollectingNeighborUpdater`。NC 更新（`neighborChanged`、`updateNeighborsAt`）和 PP 更新（`Level.neighborShapeChanged` 调用的 `neighborUpdater.shapeUpdate`）都要经过它，最后统一汇入 `addAndRun`方法：

```java
private void addAndRun(final BlockPos pos, final CollectingNeighborUpdater.NeighborUpdates update) {
    boolean runningAlready = this.count > 0; // [!code focus]
    boolean tooManyUpdates = this.maxChainedNeighborUpdates >= 0 && this.count >= this.maxChainedNeighborUpdates;
    this.count++;
    if (!tooManyUpdates) {
        if (runningAlready) { // [!code focus]
            this.addedThisLayer.add(update); // [!code focus]
        } else { // [!code focus]
            this.stack.push(update); // [!code focus]
        }
    } else if (this.count - 1 == this.maxChainedNeighborUpdates) {
        LOGGER.error("Too many chained neighbor updates. Skipping the rest. First skipped position: {}", pos.toShortString());
    }

    if (!runningAlready) { // [!code focus]
        this.runUpdates(); // [!code focus]
    }
}
```

* `runningAlready`
  `count > 0` 说明更新器此刻已经在跑更新了，也就是说，==这次调用发生在某个方块更新的处理过程中=={.important}。
* 如果已经在执行中，新的更新只会被追加到 `addedThisLayer`，随后直接返回，发出更新的方块接着跑完自己剩下的代码。
* 如果还没开始执行（`count == 0`，即最外层的调用），就把更新压进 `stack`，并立刻调用 `runUpdates`，同步把整串更新跑完再返回。

![addAndRun 的两条分支](media/collecting-neighbor-updater/add-and-run.svg)

回到前面活板门的例子，就能看明白为什么红石更新激活和手动右键表现不同了：

* 红石信号激活时，活板门的 `neighborChanged` 本身就是更新器正在执行的一条更新，此时 `count > 0`。`setBlock` 发出的 PP 更新只会被记进 `addedThisLayer`，==而并没有立刻执行=={.important}，`setBlock` 返回后，门里的水就先添加了计划刻。
* 玩家右键开关时，`toggle` 是最外层的调用，此时 `count == 0`。`setBlock` 发出的 PP 更新==会在调用里当场跑完=={.important}，相邻的水源先添加计划刻，行为和 `22w12a` 之前一致。

## 新调度是如何运行的

接下来仔细看看真正负责执行更新的循环，`runUpdates`：

```java
private void runUpdates() {
    try {
        while (!this.stack.isEmpty() || !this.addedThisLayer.isEmpty()) {
            for (int i = this.addedThisLayer.size() - 1; i >= 0; i--) { // [!code focus]
                this.stack.push(this.addedThisLayer.get(i)); // [!code focus]
            } // [!code focus]

            this.addedThisLayer.clear();
            CollectingNeighborUpdater.NeighborUpdates nextUpdates = this.stack.peek();
            if (this.debugListener != null) {
                nextUpdates.forEachUpdatedPos(this.debugListener);
            }

            while (this.addedThisLayer.isEmpty()) { // [!code focus]
                if (!nextUpdates.runNext(this.level)) { // [!code focus]
                    this.stack.pop(); // [!code focus]
                    break; // [!code focus]
                } // [!code focus]
            } // [!code focus]
        }
    } finally {
        this.stack.clear();
        this.addedThisLayer.clear();
        this.count = 0;
    }
}
```

下面有文字版的伪代码：

```text
只要栈里或本层新增列表里还有东西：
    把本层新增的更新倒序压栈（这样第一个新增的在栈顶）
    清空本层新增列表
    看栈顶那一项：
        反复执行它的下一步，直到
            全部执行完了(对应代码`!nextUpdates.runNext(this.level)`)： 弹出，回到外层循环  
            或者这一步产生了新的更新(对应代码`while (this.addedThisLayer.isEmpty())`)： 先停下，回到外层循环去处理新的 
全部结束后，清空栈，count 归零
```

这里的 `stack`，就是第一节里画的那一列待执行更新。而「倒序压栈」，也就是把新发出的更新插到之前还没执行的更新前面，还原原本的更新顺序。

那「执行它的下一步」又是什么意思呢？我们来看 `updateNeighborsAt` 对应的条目 `MultiNeighborUpdate`：

```java
@Override
public boolean runNext(final Level level) {
    Direction direction = NeighborUpdater.UPDATE_ORDER[this.idx++]; // [!code focus]
    BlockPos neighborPos = this.sourcePos.relative(direction);
    BlockState state = level.getBlockState(neighborPos);
    ...
    NeighborUpdater.executeUpdate(level, state, neighborPos, this.sourceBlock, orientation, false);
    if (this.idx < NeighborUpdater.UPDATE_ORDER.length && NeighborUpdater.UPDATE_ORDER[this.idx] == this.skipDirection) {
        this.idx++;
    }

    return this.idx < NeighborUpdater.UPDATE_ORDER.length; // [!code focus]
}
```

一个方块向六个方向发出 NC 更新，在旧版本里就是一个普通的 `for` 循环。但现在，它被拆成了一个带 `idx`（index） 字段的对象，每次调用只更新一个方向，同时记住自己走到了第几个。

换句话说，`MultiNeighborUpdate` 是一个**被挂起的 `for` 循环**。==如果在更新某个方向时，邻居的处理方法发出了新更新，循环就停在当前位置=={.important}，等新更新及其连锁更新全部处理完，再回来接着更新下一个方向。
但注意，这是 6方向，5方向 NC 更新的策略，至于 PP 更新 和 单个 NC 更新，它们都是一次性的，执行一次就出栈。

![MultiNeighborUpdate 在某个方向被打断后的栈](media/collecting-neighbor-updater/multi-neighbor.svg)

现在，我们对这套新调度就一目了然了：

> 它用「一个循环 + 自己维护的栈」模拟了原来的递归。更新的执行顺序依然是深度优先的前序遍历，和旧版本一致，只不过这个栈从 Java 调用栈搬到了堆上的 `ArrayDeque` 里。

栈搬到堆上之后，就不会再触发 `StackOverflowError` 了。作为替代，游戏在 `server.properties` 里加了上限配置 `max-chained-neighbor-updates`（默认 `1000000`）。==它按一次最外层调用内累计入队的**更新条目**数计数=={.important}，超过上限后的条目会被直接跳过，并在日志里报一次错。

### 更新条目

这是新的更新调度机制引入的新概念。更新获得了具象化的条目实例。

#### NC更新条目有：

* 单格 NC 更新 （仅对单个方块调用更新方法）
* 五向 NC 更新 （围绕一个更新核对其周围的，某个方向以外的方块调用更新方法）
* 六向 NC 更新 （围绕一个更新核对其周围方块调用更新方法）

#### PP更新条目有：

* 单格 PP 更新 （仅对单个方块调用更新方法）

#### 它们的组合

> * 比较器 更新 （围绕一个中心坐标，向其 水平方向的，1-2格内符合条件的 比较器 发送 单格 NC 更新）
> * 一阶 NC 更新 （在一个　**更新核**　的位置上发出一个 **六向 NC 更新**）
> * 二阶 NC 更新 （围绕六个 **二阶更新核** 分别发送一个 **六向 NC 更新**）
>
> * 一阶 PP 更新 （围绕一个　**更新核**　对其周围六个方向发送六个 **单格 PP 更新**）
> * 二阶 PP 更新 （围绕一个中心坐标，对二阶毗邻位置的红石粉发送 **单格 PP 更新**）

### 既然更新间顺序没变差异在哪呢？

既然更新顺序和以前分毫不差，活板门那次反转到底是怎么产生的？

问题出在：方块处理更新时，==发出子更新并不一定是处理方法里的最后一步=={.important}。

旧版本中，发出子更新就是直接方法调用，必须等**整棵子更新树全部跑完**，才会回到发出点继续往下执行。但是新版本中，发出子更新只是往 `addedThisLayer` 里记下帐，然后就结束了。==子更新的内容没有立刻执行=={.important}，代码会接着往下走，子更新树要等整个父更新处理方法返回后才会展开。

再举个例子，假如某个方块的处理方法依次做三件事：发出更新 A、执行一段代码 X、发出更新 B。

![发出 A、执行 X、发出 B 在新旧版本中的实际执行顺序](media/collecting-neighbor-updater/axb.svg)

由此可见：

> 处理方法里写在「发出子更新」后面的代码，旧版本要等整棵子树跑完才执行，新版本一定会提前到子树之前运行。
>
> 这个变化只对「在更新器内部被执行」的处理方法生效。玩家操作、计划刻、方块实体 等**最外层调用**依然和旧版本一致。

这也解释了为什么单看「谁先被更新」看不出差别：
更新条目之间的相对顺序确实没变。差异只会通过排在发出更新之后的**副作用**体现出来，比如 `scheduleTick`、后续的 `setBlock`、读取方块状态、生成实体。原版大多数行为不受影响，正是因为它们发出更新之后就没别的影响巨大的代码了；
活板门会受影响，则是因为它不巧在 `setBlock` 之后还可能添加计划刻。

> 其实，顺带还有一个不那么显眼的变化：调试时，调用栈里不再能看出更新的因果链了。旧版本在断点处看一眼调用栈，顺着栈帧就能一路追回去，知道这次更新是被哪个方块触发的。但新版本里它被压平，前面的触发关系已经不在栈上，只留在 `ArrayDeque` 的执行历史里了。
