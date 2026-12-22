---
title: LevelEvent.java中的世界事件
permalink: /mcCodeIndex/LevelEvents
---

| ID   | 名称                              | 种类        | 描述                                      |
|------|-----------------------------------|-------------|--------------------------------------------------|
| 1000 | SOUND_DISPENSER_DISPENSE          | Sound      | 分配器成功分配物品的声音。                       |
| 1001 | SOUND_DISPENSER_FAIL              | Sound      | 分配器分配失败的声音。                           |
| 1002 | SOUND_DISPENSER_PROJECTILE_LAUNCH | Sound      | 分配器发射投射物（如箭）的声音。                  |
| 1004 | SOUND_FIREWORK_SHOOT              | Sound      | 烟花火箭发射的声音。                             |
| 1009 | SOUND_EXTINGUISH_FIRE             | Sound      | 用水熄灭火焰的声音。                             |
| 1010 | SOUND_PLAY_JUKEBOX_SONG           | Sound      | 播放唱片机歌曲的声音。                           |
| 1011 | SOUND_STOP_JUKEBOX_SONG           | Sound      | 停止唱片机歌曲的声音。                           |
| 1015 | SOUND_GHAST_WARNING               | Sound      | 恶魂警告叫声。                                   |
| 1016 | SOUND_GHAST_FIREBALL              | Sound      | 恶魂火球发射声音。                               |
| 1017 | SOUND_DRAGON_FIREBALL             | Sound      | 末影龙火球发射声音。                             |
| 1018 | SOUND_BLAZE_FIREBALL              | Sound      | 烈焰人火球发射声音。                             |
| 1019 | SOUND_ZOMBIE_WOODEN_DOOR          | Sound      | 僵尸破坏木门的声音。                             |
| 1020 | SOUND_ZOMBIE_IRON_DOOR            | Sound      | 僵尸破坏铁门的声音。                             |
| 1021 | SOUND_ZOMBIE_DOOR_CRASH           | Sound      | 僵尸撞门失败的声音。                             |
| 1022 | SOUND_WITHER_BLOCK_BREAK          | Sound      | 凋灵破坏方块的声音。                             |
| 1023 | SOUND_WITHER_BOSS_SPAWN           | Sound      | 凋灵 Boss 生成的声音。                           |
| 1024 | SOUND_WITHER_BOSS_SHOOT           | Sound      | 凋灵 Boss 射击声音。                             |
| 1025 | SOUND_BAT_LIFTOFF                 | Sound      | 蝙蝠起飞的声音。                                 |
| 1026 | SOUND_ZOMBIE_INFECTED             | Sound      | 村民被僵尸感染的声音。                           |
| 1027 | SOUND_ZOMBIE_CONVERTED            | Sound      | 僵尸村民治愈转换的声音。                         |
| 1028 | SOUND_DRAGON_DEATH                | Sound      | 末影龙死亡的声音。                               |
| 1029 | SOUND_ANVIL_BROKEN                | Sound      | 铁砧损坏的声音（使用过多）。                     |
| 1030 | SOUND_ANVIL_USED                  | Sound      | 铁砧使用声音。                                   |
| 1031 | SOUND_ANVIL_LAND                  | Sound      | 铁砧掉落着陆声音。                               |
| 1032 | SOUND_PORTAL_TRAVEL               | Sound      | 传送门旅行声音。                                 |
| 1033 | SOUND_CHORUS_GROW                 | Sound      | 副歌果生长声音。                                 |
| 1034 | SOUND_CHORUS_DEATH                | Sound      | 副歌果死亡声音。                                 |
| 1035 | SOUND_BREWING_STAND_BREW          | Sound      | 酿造台酿造声音。                                 |
| 1038 | SOUND_END_PORTAL_SPAWN            | Sound      | 末地传送门生成声音。                             |
| 1039 | SOUND_PHANTOM_BITE                | Sound      | 幻翼咬合声音。                                   |
| 1040 | SOUND_ZOMBIE_TO_DROWNED           | Sound      | 僵尸转换为溺尸的声音。                           |
| 1041 | SOUND_HUSK_TO_ZOMBIE              | Sound      | 尸壳转换为僵尸的声音。                           |
| 1042 | SOUND_GRINDSTONE_USED             | Sound      | 磨石使用声音。                                   |
| 1043 | SOUND_PAGE_TURN                   | Sound      | 翻页声音（书）。                                 |
| 1044 | SOUND_SMITHING_TABLE_USED         | Sound      | 锻造台使用声音。                                 |
| 1045 | SOUND_POINTED_DRIPSTONE_LAND      | Sound      | 尖滴岩滴落着陆声音。                             |
| 1046 | SOUND_DRIP_LAVA_INTO_CAULDRON     | Sound      | 熔岩滴入大釜声音。                               |
| 1047 | SOUND_DRIP_WATER_INTO_CAULDRON    | Sound      | 水滴入大釜声音。                                 |
| 1048 | SOUND_SKELETON_TO_STRAY           | Sound      | 骷髅转换为流浪者声音。                           |
| 1049 | SOUND_CRAFTER_CRAFT               | Sound      | 自动合成机合成成功声音。                         |
| 1050 | SOUND_CRAFTER_FAIL                | Sound      | 自动合成机合成失败声音。                         |
| 1051 | SOUND_WIND_CHARGE_SHOOT           | Sound      | 风充能射击声音。                                 |
| 1500 | COMPOSTER_FILL                    | Block Event| 堆肥器填充粒子/声音。                            |
| 1501 | LAVA_FIZZ                         | Block Event| 岩浆沸腾声音。                                   |
| 1502 | REDSTONE_TORCH_BURNOUT            | Block Event| 红石火把烧毁声音。                               |
| 1503 | END_PORTAL_FRAME_FILL             | Block Event| 末地传送门框架填充粒子。                         |
| 1504 | DRIPSTONE_DRIP                    | Block Event| 滴岩滴落粒子。                                   |
| 1505 | PARTICLES_AND_SOUND_PLANT_GROWTH  | Mixed      | 植物生长粒子和声音。                             |
| 2000 | PARTICLES_SHOOT_SMOKE             | Particles  | 发射烟雾粒子。                                   |
| 2001 | PARTICLES_DESTROY_BLOCK           | Particles  | 方块破坏粒子。                                   |
| 2002 | PARTICLES_SPELL_POTION_SPLASH     | Particles  | 药水飞溅粒子。                                   |
| 2003 | PARTICLES_EYE_OF_ENDER_DEATH      | Particles  | 末影之眼死亡粒子。                               |
| 2004 | PARTICLES_MOBBLOCK_SPAWN          | Particles  | 生物方块生成粒子。                               |
| 2006 | PARTICLES_DRAGON_FIREBALL_SPLASH  | Particles  | 末影龙火球飞溅粒子。                             |
| 2007 | PARTICLES_INSTANT_POTION_SPLASH   | Particles  | 即时药水飞溅粒子。                               |
| 2008 | PARTICLES_DRAGON_BLOCK_BREAK      | Particles  | 末影龙破坏方块粒子。                             |
| 2009 | PARTICLES_WATER_EVAPORATING       | Particles  | 水蒸发粒子。                                     |
| 2010 | PARTICLES_SHOOT_WHITE_SMOKE       | Particles  | 发射白色烟雾粒子。                               |
| 2011 | PARTICLES_BEE_GROWTH              | Particles  | 蜜蜂生长粒子。                                   |
| 2012 | PARTICLES_TURTLE_EGG_PLACEMENT    | Particles  | 海龟蛋放置粒子。                                 |
| 2013 | PARTICLES_SMASH_ATTACK            | Particles  | 粉碎攻击粒子。                                   |
| 3000 | ANIMATION_END_GATEWAY_SPAWN       | Animation  | 末地通道生成动画。                               |
| 3001 | ANIMATION_DRAGON_SUMMON_ROAR      | Animation  | 末影龙召唤咆哮动画。                             |
| 3002 | PARTICLES_ELECTRIC_SPARK          | Particles  | 电火花粒子。                                     |
| 3003 | PARTICLES_AND_SOUND_WAX_ON        | Mixed      | 蜡烛上蜡粒子和声音。                             |
| 3004 | PARTICLES_WAX_OFF                 | Particles  | 蜡烛去蜡粒子。                                   |
| 3005 | PARTICLES_SCRAPE                  | Particles  | 刮擦粒子（氧化铜）。                             |
| 3006 | PARTICLES_SCULK_CHARGE            | Particles  | 蠭鸣充能粒子。                                   |
| 3007 | PARTICLES_SCULK_SHRIEK            | Particles  | 蠭鸣尖啸粒子。                                   |
| 3008 | PARTICLES_AND_SOUND_BRUSH_BLOCK_COMPLETE | Mixed | 刷子完成方块粒子和声音。                         |
| 3009 | PARTICLES_EGG_CRACK               | Particles  | 鸡蛋破裂粒子。                                   |
| 3011 | PARTICLES_TRIAL_SPAWNER_SPAWN     | Particles  | 试炼生成器生成粒子。                             |
| 3012 | PARTICLES_TRIAL_SPAWNER_SPAWN_MOB_AT | Particles | 试炼生成器在指定位置生成生物粒子。               |
| 3013 | PARTICLES_TRIAL_SPAWNER_DETECT_PLAYER | Particles | 试炼生成器检测玩家粒子。                         |
| 3014 | ANIMATION_TRIAL_SPAWNER_EJECT_ITEM| Animation  | 试炼生成器弹出物品动画。                         |
| 3015 | ANIMATION_VAULT_ACTIVATE          | Animation  | 金库激活动画。                                   |
| 3016 | ANIMATION_VAULT_DEACTIVATE        | Animation  | 金库停用动画。                                   |
| 3017 | ANIMATION_VAULT_EJECT_ITEM        | Animation  | 金库弹出物品动画。                               |
| 3018 | ANIMATION_SPAWN_COBWEB            | Animation  | 生成蜘蛛网动画。                                 |
| 3019 | PARTICLES_TRIAL_SPAWNER_DETECT_PLAYER_OMINOUS | Particles | 试炼生成器不祥检测玩家粒子。                     |
| 3020 | PARTICLES_TRIAL_SPAWNER_BECOME_OMINOUS | Particles | 试炼生成器变为不祥粒子。                         |
| 3021 | PARTICLES_TRIAL_SPAWNER_SPAWN_ITEM| Particles  | 试炼生成器生成物品粒子。                         |

- **总数**: 71 个事件。(2025-11-28)
- **用途**: 这些 ID 用于服务器向客户端发送 `ClientboundLevelEventPacket`，在 BlockPos 位置触发效果。
