---
pageLayout: home
home: true
permalink: /Vector3/Overview/
config:
  - type: doc-hero
    full: false
    hero:
      name: Vector3
      text: 让回放动起来
      tagline: Flashback 的扩展模组：图形、光源、特效和镜头，都能打关键帧
      actions:
        - theme: brand
          text: 快速开始
          link: /Vector3/QuickStart/
        - theme: alt
          text: 看看能做什么
          link: /Vector3/Shapes/
        - theme: alt
          text: Github仓库
          link: https://github.com/hotpad100c/vector3
  - type: custom
title: 概览
createTime: 2026/12/25 12:00:00
---
<script setup>
import RepoCard from 'vuepress-theme-plume/features/RepoCard.vue'
</script>

# Vector3 使用文档

<RepoCard repo="hotpad100c/vector3" />

:::: demo-wrapper

Vector3 是 [Flashback](https://modrinth.com/mod/flashback) 的扩展模组。Flashback 负责录制和回放，Vector3 在它的时间轴上加了一批新轨道：==3D 图形、文字、粒子、爆破、实体姿态、光源、屏幕特效和更多镜头控制==。

所有东西都用关键帧控制，在编辑器里看到的就是导出的结果。

本文档对应 ==Minecraft 26.3、Vector3 1.6.0==。

::::

@media blast_explode 用「爆破」把一间小屋炸开

## 功能地图

| 想做什么 | 看哪一页 |
| --- | --- |
| 在画面里放方块、模型、箭头、线框 | [图形](/Vector3/Shapes/) |
| 放文字、图片、视频 | [文字与媒体](/Vector3/TextMedia/) |
| 喷火花、拖尾、烟雾 | [粒子发射器](/Vector3/Particles/) |
| 把世界的一块搬走，或者炸开、拼回来 | [区域图形与爆破](/Vector3/AreaBlast/) |
| 让生物摆姿势 | [实体姿态](/Vector3/EntityPose/) |
| 打光、投影、体积光 | [光源](/Vector3/Lights/) |
| 调色、景深、泛光、转场 | [屏幕特效](/Vector3/ScreenVFX/) |
| 环绕、希区柯克变焦、跟拍、手持感 | [相机](/Vector3/Camera/) |
| 用鼠标直接拖动画面里的东西 | [视口操纵器与界面](/Vector3/Viewport/) |
| 曲线、循环、跳过、冻结、批量编辑 | [时间轴](/Vector3/Timeline/) |
| 用公式驱动参数 | [表达式](/Vector3/Expressions/) |
| 拼接多段回放、复用一套动画 | [片段与预制](/Vector3/ClipsPrefabs/) |
| 让 AI 帮忙编辑，或遇到了问题 | [AI 控制、兼容性与常见问题](/Vector3/Faq/) |

## 基础工作流

::: timeline

- 录制

  用 Flashback 录一段回放，再打开它进入编辑器。也可以用「空项目」从一片虚空开始。

- 添加元素

  点时间轴左下角的「添加元素」，选一种轨道，在播放头的位置打下关键帧。

- 调整

  在「属性」窗口改数值，或在视口里用操纵器拖动。移动播放头，再打一个关键帧，中间的过程会自动补上。

- 导出

  用 Flashback 的「文件」菜单导出视频。操纵器、轨迹线等辅助线不会出现在成片里。

:::
