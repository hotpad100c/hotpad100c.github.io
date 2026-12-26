---
permalink: /Vector3/Expressions/
title: 表达式
createTime: 2026/12/25 12:00:00
---

表达式用一行公式控制参数，不用打一堆关键帧。例如让方块一直上下浮动：

@media expr_float 位置 Y 写成 value + sin(time * 2) * 0.5

任何轨道的数值、颜色、勾选框和文字都能写表达式。

## 添加表达式

1. 选中关键帧，在属性面板里==右键==点一行。
2. 选「添加表达式」，再选全部分量，或单独的 x、y、z。

@media ui_context 右键添加表达式

3. 在编辑器里写公式。结果会实时显示，写错了会用红色波浪线标出来。

@media ui_expr 左边：参数下方显示公式和结果；右边：表达式编辑器

- 打勾的框可以暂时关掉表达式，`x` 是删除。
- 有表达式的轨道，时间轴右侧会显示 `fx`。
- 一条轨道上的表达式对==整条轨道==有效，不只是当前的关键帧。

:::tip 从 value 开始
新建的表达式是 `value`，就是关键帧原来的值。在它后面加东西，例如 `value + 1`，关键帧的动画就会保留下来。
:::

## 常用的写法

| 效果 | 写在哪里 | 表达式 |
| --- | --- | --- |
| 上下浮动 | 位置 y | `value + sin(time * 2) * 0.5` |
| 一直旋转 | 旋转 y | `time * 90` |
| 随机抖动 | 位置，全部分量 | `value + vec(wiggle(3, 0.1, 1), wiggle(3, 0.1, 2), wiggle(3, 0.1, 3))` |
| 跟着另一个图形 | 位置，全部分量 | `Cube.position + vec(0, 2, 0)` |
| 箭头指向图形 | 终点，全部分量 | `self.local(Sphere.world(vec(0, 0, 0)))` |
| 计时器 | 文本 | `{pad(floor(time / 60), 2, "0")}:{pad(floor(time % 60), 2, "0")}` |
| 血量颜色 | 颜色，全部分量 | `lerp(vec(1, 0, 0, 1), vec(0, 1, 0, 1), entity("Steve").health / entity("Steve").max_health)` |
| 靠近才显示 | 可见 | `distance(camera.position, self.world(vec(0, 0, 0))) < 10` |

`Cube`、`Sphere` 是图形的名称，`Steve` 是实体的名字，换成你自己的。

:::warning 三角函数用弧度
`sin`、`cos` 等接收弧度，旋转参数用角度。需要时用 `rad()` 和 `deg()` 转换。
:::

## 在文字里用

文本参数里，花括号中的内容会被计算，其他照原样显示：

```text
速度：{format("%.1f", entity("Steve").speed)} m/s
```

想显示花括号本身，写 `{{` 和 `}}`。

## 变量

| 名称 | 含义 |
| --- | --- |
| `time`、`tick` | 时间轴的秒数和 tick 数 |
| `value` | 这个参数的关键帧值 |
| `self` | 当前轨道的其他参数，例如 `self.position` |
| `camera` | 相机：`.position` `.yaw` `.pitch` `.fov` |
| `global.名称` | 自己定义的全局变量 |
| `pi`、`e`、`true`、`false` | 常量 |
| 图形或轨道的名称 | 引用它的参数，例如 `Cube.position.y` |

名称里有空格或特殊符号时，写成 `track("我的 图形")`。不想手写时，右键点那个参数，选「复制引用」。

分量用 `.x .y .z .w` 或 `.r .g .b .a`。

### 局部变量

用 `let` 给中间结果起名字，用分号隔开：

```text
let d = distance(camera.position, self.position);
d < 10 ? 1 : 0
```

`//` 后面是注释。

### 全局变量

在表达式编辑器的「全局变量」页签里添加，所有表达式都能用。点它的「实体」下拉框，可以把一个实体绑定成变量，之后写 `global.steve.health` 就行。

## 读取实体

`entity("名字或 UUID")` 可以读取：

- **位置和朝向**：`position` `eye` `look` `yaw` `pitch` `head_yaw` `body_yaw`
- **运动**：`velocity`（格/秒）`speed` `motion`
- **状态**：`health` `max_health` `on_ground` `sprinting` `sneaking` `alive` `age`
- **其他**：`type` `name` `uuid` `width` `height`

还可以用 `.nbt`、`.data`、`.field` 读更底层的数据，例如 `entity("Steve").nbt.Inventory[0].count`。

:::info
回放只记录了客户端收到的数据。村民的交易、其他玩家的背包等只在服务端的内容读不到。
:::

## 函数

### 数学

对向量使用时，会分别计算每个分量。

| 函数 | 说明 |
| --- | --- |
| `sin` `cos` `tan` `asin` `acos` `atan` `atan2(y, x)` | 三角函数（弧度） |
| `rad(角度)` `deg(弧度)` | 单位转换 |
| `sqrt` `exp` `log` `abs` `sign` | 平方根、指数、对数、绝对值、正负号 |
| `floor` `ceil` `fract` `round(x, 位数)` | 取整、取小数部分、四舍五入 |
| `pow(a, b)` `mod(a, b)` | 乘方、取余 |
| `min` `max` `clamp(x, 最小, 最大)` | 限制范围 |
| `lerp(a, b, t)` | 从 a 过渡到 b，t 为 0~1 |
| `step(边界, x)` `smoothstep(开始, 结束, x)` | 跳变、平滑过渡 |
| `remap(x, 原最小, 原最大, 新最小, 新最大)` | 换算到另一个范围 |

### 随机

结果由种子和时间决定，预览和导出完全一样。

| 函数 | 说明 |
| --- | --- |
| `rand(种子)` `rand(种子, 最小, 最大)` | 固定的随机数 |
| `noise(x)` `noise(x, 种子)` | 平滑的噪声，约 -1~1 |
| `wiggle(频率, 幅度, 种子)` | 随时间抖动 |

### 向量和文本

| 函数 | 说明 |
| --- | --- |
| `vec(x, y, z)` | 组成向量，2~4 个数 |
| `dot` `cross` `length` `distance(a, b)` `normalize` | 点乘、叉乘、长度、距离、单位向量 |
| `len(x)` | 分量数或字数 |
| `str(x, 位数)` `format(格式, …)` | 数字转文本 |
| `pad(x, 宽度, 填充)` | 在左边补齐 |
| `upper` `lower` `substr(文本, 开始, 长度)` `num(文本)` | 大小写、截取、转数字 |
| `uuid(x)` | 转成标准 UUID |

### 坐标转换

`local(世界坐标)` 和 `world(局部坐标)` 在图形自己的坐标和世界坐标之间换算，用在 `self` 或其他图形后面，例如 `Sphere.world(vec(0, 0, 0))` 是球心的世界坐标。

## 运算符

优先级从低到高：

| 运算符 | 说明 |
| --- | --- |
| `a ? b : c` | 如果 a 成立取 b，否则取 c |
| <code>&#124;&#124;</code> | 或 |
| `&&` | 且 |
| `==` `!=` | 相等、不等 |
| `<` `<=` `>` `>=` | 比较 |
| `+` `-` | 加减；有文本时 `+` 是拼接 |
| `*` `/` `%` | 乘、除、取余 |
| `-x` `!x` | 负号、取反 |
| `^` | 乘方 |

向量之间的 `*` 是逐个分量相乘，不是点乘。

## 限制

- 添加、修改、删除表达式不能用 `Ctrl+Z` 撤销。
- 批量编辑时看不到表达式。
- `camera` 和 `entity()` 可能慢一帧。
- 两个表达式互相引用会报错。
- 很长的一行会被截断，请用 `Shift+Enter` 换行。
- 视野、时间等 Flashback 自带的轨道，对 `value` 做复杂运算时结果是近似的。
