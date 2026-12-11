// 「语法」下拉栏的数据：plume 提供的 Markdown 扩展。
//
// 来源：vuepress-plugin-md-power@1.0.0-rc.173（容器与嵌入语法的实现和类型注释）、
//       vuepress-theme-plume@1.0.0-rc.173（默认开启哪些）、本博客的 docs/.vuepress/config.ts。
//
// 字段：
//   name   下拉栏里显示的名字
//   text   插入的内容；「‸」标出插入后光标的位置，选中了文字时，选中的文字会放到「‸」处
//   block  true：独占若干行（插入前后会自动补换行）；否则插在光标处
//   needs  这个语法在本博客当前配置下没有开启时，写需要打开的 markdown 选项名（docs/.vuepress/config.ts）
//   action 特殊动作（frontmatter / today），不是插入模板
//
// 本博客当前配置：markdown: { pdf, collapse, field, abbr, timeline }，其余取主题默认值。
// 默认就能用的：提示块与 GitHub 提示、tabs、code-tabs、steps、card 系列、demo-wrapper、对齐与 flex、
//   ==高亮==、上下标、脚注、任务列表、file-tree、!!隐秘文本!!、::图标::、数学公式、include。
export const CARET = '‸'

export const SYNTAX = [
  {
    group: '文章',
    items: [
      { name: '文章头（frontmatter，含今天日期）', action: 'frontmatter' },
      { name: '今天的日期', action: 'today' },
    ],
  },
  {
    group: '提示与折叠',
    items: [
      { name: '提示 ::: tip', text: '::: tip 标题\n‸内容\n:::', block: true },
      { name: '注意 ::: note', text: '::: note 标题\n‸内容\n:::', block: true },
      { name: '信息 ::: info', text: '::: info 标题\n‸内容\n:::', block: true },
      { name: '警告 ::: warning', text: '::: warning 标题\n‸内容\n:::', block: true },
      { name: '危险 ::: danger', text: '::: danger 标题\n‸内容\n:::', block: true },
      { name: '折叠块 ::: details', text: '::: details 标题\n‸内容\n:::', block: true },
      { name: 'GitHub 提示 > [!NOTE]', text: '> [!NOTE]\n> ‸内容', block: true },
      { name: '折叠面板 ::: collapse', text: '::: collapse accordion\n- + 标题一\n\n  ‸内容\n\n- - 标题二\n\n  内容\n:::', block: true },
    ],
  },
  {
    group: '布局与容器',
    items: [
      { name: '标签页 ::: tabs', text: '::: tabs#id\n\n@tab:active 标签一\n\n‸内容\n\n@tab 标签二\n\n内容\n\n:::', block: true },
      { name: '代码分组 ::: code-tabs', text: '::: code-tabs\n@tab pnpm\n```sh\n‸pnpm add xxx\n```\n@tab npm\n```sh\nnpm i xxx\n```\n:::', block: true },
      { name: '步骤 ::: steps', text: '::: steps\n1. 步骤一\n\n   ‸说明\n\n2. 步骤二\n\n   说明\n:::', block: true },
      { name: '时间线 ::: timeline', text: '::: timeline\n- 标题一\n  time="Q1"\n\n  ‸内容\n\n- 标题二\n  time="Q2"\n\n  内容\n:::', block: true },
      { name: '文件树 ::: file-tree', text: '::: file-tree\n\n- docs\n  - README.md\n  - ‸posts\n    - 文章.md\n:::', block: true },
      { name: '演示框 ::: demo-wrapper', text: '::: demo-wrapper title="标题"\n‸内容\n:::', block: true },
      { name: '卡片 ::: card', text: '::: card title="标题" icon="ri:book-line"\n‸内容\n:::', block: true },
      { name: '卡片网格 :::: card-grid', text: ':::: card-grid\n\n::: card title="卡片一"\n‸内容\n:::\n\n::: card title="卡片二"\n内容\n:::\n\n::::', block: true },
      { name: '卡片瀑布流 :::: card-masonry', text: ':::: card-masonry cols="2" gap="10"\n\n::: card title="卡片一"\n‸内容\n:::\n\n::: card title="卡片二"\n内容\n:::\n\n::::', block: true },
      { name: '居中 ::: center', text: '::: center\n‸内容\n:::', block: true },
      { name: '靠右 ::: right', text: '::: right\n‸内容\n:::', block: true },
      { name: '弹性布局 ::: flex', text: '::: flex center gap="16"\n‸内容\n:::', block: true },
      { name: '字段 ::: field', text: '::: field name="id" type="string" required default="xxx"\n‸说明\n:::', block: true },
      { name: '字段组 :::: field-group', text: ':::: field-group\n\n::: field name="a" type="string"\n‸说明\n:::\n\n::: field name="b" type="number" optional\n说明\n:::\n\n::::', block: true },
      { name: '表格容器 ::: table', text: '::: table title="表格标题" copy\n\n| 列一 | 列二 |\n| --- | --- |\n| ‸内容 | 内容 |\n\n:::', block: true, needs: 'table' },
      { name: '聊天 ::: chat', text: '::: chat\n{:2026-01-01 12:00}\n\n{用户}\n‸你好\n\n{.}\n你好！\n:::', block: true, needs: 'chat' },
      { name: 'npm 命令转换 ::: npm-to', text: '::: npm-to\n```sh\n‸npm i vuepress\n```\n:::', block: true, needs: 'npmTo' },
    ],
  },
  {
    group: '行内格式',
    items: [
      { name: '粗体 **文字**', text: '**‸文字**' },
      { name: '斜体 *文字*', text: '*‸文字*' },
      { name: '删除线 ~~文字~~', text: '~~‸文字~~' },
      { name: '行内代码 `code`', text: '`‸code`' },
      { name: '高亮 ==文字==', text: '==‸文字==' },
      { name: '上标 ^文字^', text: '^‸文字^' },
      { name: '下标 ~文字~', text: '~‸文字~' },
      { name: '隐秘文本 !!文字!!', text: '!!‸文字!!' },
      { name: '图标 ::mdi:home::', text: '::‸mdi:home::' },
      { name: '缩写 *[HTML]: …', text: '*[HTML]: ‸Hyper Text Markup Language', block: true },
      { name: '脚注引用 [^1]', text: '[^‸1]' },
      { name: '脚注内容 [^1]: …', text: '[^1]: ‸脚注内容', block: true },
      { name: '任务列表 - [ ]', text: '- [ ] ‸待办\n- [x] 已完成', block: true },
      { name: '行内公式 $…$', text: '$‸E=mc^2$' },
      { name: '公式块 $$…$$', text: '$$\n‸E=mc^2\n$$', block: true },
    ],
  },
  {
    group: '代码块',
    items: [
      { name: '代码块', text: '```‸\n\n```', block: true },
      { name: '带标题的代码块', text: '```java title="Example.java"\n‸\n```', block: true },
      { name: '指定行高亮 {2,4-5}', text: '```java {2,4-5}\n‸\n```', block: true },
      { name: '显示行号 :line-numbers', text: '```java :line-numbers\n‸\n```', block: true },
      { name: '行尾标注：新增 // [!code ++]', text: ' // [!code ++]' },
      { name: '行尾标注：删除 // [!code --]', text: ' // [!code --]' },
      { name: '行尾标注：高亮 // [!code highlight]', text: ' // [!code highlight]' },
      { name: '行尾标注：聚焦 // [!code focus]', text: ' // [!code focus]' },
    ],
  },
  {
    group: '嵌入与引用',
    items: [
      { name: 'PDF @[pdf]', text: '@[pdf](‸/files/xxx.pdf)', block: true },
      { name: '引入文件 <!-- @include -->', text: '<!-- @include: ‸./file.md -->', block: true },
      { name: 'B 站视频 @[bilibili]', text: '@[bilibili](‸BV号)', block: true, needs: 'bilibili' },
      { name: 'YouTube 视频 @[youtube]', text: '@[youtube](‸视频ID)', block: true, needs: 'youtube' },
      { name: 'AcFun 视频 @[acfun]', text: '@[acfun](‸ac号)', block: true, needs: 'acfun' },
      { name: '视频播放器 @[artPlayer]', text: '@[artPlayer](‸视频地址)', block: true, needs: 'artPlayer' },
      { name: '音频 @[audioReader]', text: '@[audioReader](‸音频地址)', block: true, needs: 'audioReader' },
      { name: 'Can I use @[caniuse]', text: '@[caniuse](‸feature)', block: true, needs: 'caniuse' },
      { name: 'CodePen @[codepen]', text: '@[codepen](‸user/pen_id)', block: true, needs: 'codepen' },
      { name: 'CodeSandbox @[codesandbox]', text: '@[codesandbox](‸id)', block: true, needs: 'codeSandbox' },
      { name: 'JSFiddle @[jsfiddle]', text: '@[jsfiddle](‸id)', block: true, needs: 'jsfiddle' },
      { name: '代码树 @[code-tree]', text: '@[code-tree](‸path)', block: true, needs: 'codeTree' },
      { name: '演示 @[demo vue]', text: '@[demo vue](‸path)', block: true, needs: 'demo' },
    ],
  },
]

// 组件：Vue 组件写在 Markdown 里。LinkCard / RepoCard 是 plume 自带的，其余是本博客自己的（docs/.vuepress/components）
export const COMPONENTS = {
  group: 'Vue 组件',
  items: [
    { name: '链接卡片 <LinkCard>（plume）', text: '<LinkCard title="‸标题" href="/" description="描述" />', block: true },
    { name: '仓库卡片 <RepoCard>（plume）', text: '<RepoCard repo="‸owner/repo" />', block: true },
    { name: '镜像框 <MirrorFrame>（本博客）', text: '<MirrorFrame src="/mirror/‸" title="标题" />', block: true },
    { name: '技能图标 <SkillIcons>（本博客）', text: '<SkillIcons list="‸java,python" />', block: true },
  ],
}
