package ml.mypals.ryansrenderingkit.docs;

import ml.mypals.ryansrenderingkit.builders.shapeBuilders.ShapeGenerator;
import ml.mypals.ryansrenderingkit.builders.vertexBuilders.VertexBuilder;
import ml.mypals.ryansrenderingkit.era.Era;
import ml.mypals.ryansrenderingkit.shape.DrawScope;
import ml.mypals.ryansrenderingkit.shape.RenderHint;
import ml.mypals.ryansrenderingkit.shape.Shape;
import ml.mypals.ryansrenderingkit.shape.basics.BoxLikeShape.BoxTransformer;
import ml.mypals.ryansrenderingkit.shape.basics.CircleLikeShape;
import ml.mypals.ryansrenderingkit.shape.basics.tags.DrawableLine;
import ml.mypals.ryansrenderingkit.shape.box.BoxShape;
import ml.mypals.ryansrenderingkit.shape.line.LineShape;
import ml.mypals.ryansrenderingkit.shape.line.StripLineShape;
import ml.mypals.ryansrenderingkit.shape.minecraftBuiltIn.EntityShape;
import ml.mypals.ryansrenderingkit.shape.minecraftBuiltIn.TextShape;
import ml.mypals.ryansrenderingkit.shapeManagers.ShapeRegistry;
import ml.mypals.ryansrenderingkit.transform.shapeTransformers.DefaultTransformer;
import ml.mypals.ryansrenderingkit.utils.Compat;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemDisplayContext;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.phys.Vec3;

import java.awt.Color;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

/**
 * 文档里的示例代码。页面用 @example 引用各个 region，文档的图片和视频也由同一份代码拍出来。
 */
public final class DocExamples {
    private DocExamples() {
    }

    // region helpers
    static Identifier id(String name) {
        return Compat.id("my_mod", "examples/" + name);
    }

    static float gameTime() {
        return Minecraft.getInstance().level.getGameTime();
    }
    // endregion

    static void quickstart_sphere(Vec3 pos) {
        // region quickstart_sphere
        ShapeRegistry.add(id("cool_sphere"), ShapeGenerator.generateSphere()
                .pos(pos)
                .radius(2.5f)
                .color(Color.BLUE)
                .build(RenderHint.DYNAMIC));
        // endregion
    }

    static void face_circle(Vec3 pos) {
        // region face_circle
        ShapeRegistry.add(id("face_circle"), ShapeGenerator.generateFaceCircle()
                .pos(pos)
                .radius(2.0f)
                .segments(64)
                .axis(CircleLikeShape.CircleAxis.Y)
                .color(new Color(255, 170, 0, 180))
                .build(RenderHint.STATIC));
        // endregion
    }

    static void line_circle(Vec3 pos) {
        // region line_circle
        ShapeRegistry.add(id("line_circle"), ShapeGenerator.generateLineCircle()
                .pos(pos)
                .radius(2.0f)
                .segments(64)
                .axis(CircleLikeShape.CircleAxis.Y)
                .lineWidth(3.0f)
                .color(new Color(0, 90, 255))
                .transform(t -> {
                    float time = gameTime();
                    t.setShapeLocalRotationDegrees(0, time * 4, 0);   // 绕自身的轴旋转
                    t.setShapeWorldRotationDegrees(time * 4, 0, 0);   // 整体翻转
                })
                .build(RenderHint.DYNAMIC));
        // endregion
    }

    static void sphere(Vec3 pos) {
        // region sphere
        ShapeRegistry.add(id("sphere"), ShapeGenerator.generateSphere()
                .pos(pos.add(-2.5, 0, 0))
                .radius(1.5f)
                .segments(32)
                .color(new Color(255, 60, 90, 170))
                .seeThrough(true)     // 隔着方块也能看到
                .build(RenderHint.STATIC));

        ShapeRegistry.add(id("sphere_normal"), ShapeGenerator.generateSphere()
                .pos(pos.add(2.5, 0, 0))
                .radius(1.5f)
                .segments(32)
                .color(new Color(255, 60, 90, 170))
                .seeThrough(false)    // 被方块挡住的部分不可见
                .build(RenderHint.STATIC));
        // endregion
    }

    static void sphere_family(Vec3 pos) {
        // region sphere_family
        Shape sun = ShapeGenerator.generateSphere()
                .pos(pos)
                .radius(2.0f)
                .segments(6)
                .color(new Color(255, 170, 0, 220))
                .transform(t -> {
                    float time = gameTime();
                    t.setShapeWorldRotationDegrees(0, time * 3, 0);
                    t.setShapeWorldPivot(pos.add(0, Math.sin(time * 0.1) * 0.8, 0));
                })
                .build(RenderHint.DYNAMIC);

        Shape earth = ShapeGenerator.generateSphere()
                .pos(new Vec3(6, 0, 0))          // 相对父形状的位置
                .radius(1.0f)
                .segments(5)
                .color(new Color(0, 120, 255, 220))
                .transform(t -> t.setShapeWorldRotationDegrees(0, gameTime() * 6, 0))
                .build(RenderHint.DYNAMIC);

        Shape moon = ShapeGenerator.generateSphere()
                .pos(new Vec3(2.5, 0, 0))
                .radius(0.4f)
                .segments(5)
                .color(new Color(255, 0, 251, 220))
                .build(RenderHint.DYNAMIC);

        sun.addChild(earth);
        earth.addChild(moon);

        // 子形状也要各自加入，才会被绘制
        ShapeRegistry.add(id("family/sun"), sun);
        ShapeRegistry.add(id("family/earth"), earth);
        ShapeRegistry.add(id("family/moon"), moon);
        // endregion
    }

    static void obj_model(Vec3 pos) {
        // region obj_model
        ShapeRegistry.add(id("obj_model"), ShapeGenerator.generateObjModel()
                .pos(pos)
                .model(Compat.id("ryansrenderingkit", "models/monkey.obj"))
                .transform(t -> {
                    t.setShapeWorldRotationDegrees(0, gameTime() * 5, 0);

                    Shape shape = t.getShape();
                    shape.setBaseColor(shape.isPlayerLookingAt().hit
                            ? new Color(255, 0, 72, 180)     // 被看着时变红
                            : new Color(0, 160, 70, 180));
                })
                .build(RenderHint.DYNAMIC));
        // endregion
    }

    static void obj_outline(Vec3 pos) {
        // region obj_outline
        ShapeRegistry.add(id("obj_outline"), ShapeGenerator.generateObjModelOutline()
                .pos(pos)
                .model(Compat.id("ryansrenderingkit", "models/monkey.obj"))
                .lineWidth(2.0f)
                .color(new Color(0, 60, 160))
                .transform(t -> t.setShapeWorldRotationDegrees(0, gameTime() * 5, 0))
                .build(RenderHint.DYNAMIC));
        // endregion
    }

    static void cone(Vec3 pos) {
        // region cone
        ShapeRegistry.add(id("cone"), ShapeGenerator.generateCone()
                .pos(pos)
                .radius(1.5f)
                .height(3.0f)
                .segments(32)
                .axis(CircleLikeShape.CircleAxis.Y)
                .color(new Color(255, 90, 0, 190))
                .transform(t -> {
                    float time = gameTime();
                    t.setShapeWorldRotationDegrees(time * 3, 0, 0);

                    // 分段数在 3 到 23 之间循环
                    double f = (Math.sin(time * 0.1) + 1) / 2;
                    t.setSegment((int) (3 + f * 20));
                })
                .build(RenderHint.DYNAMIC));
        // endregion
    }

    static void cone_wire(Vec3 pos) {
        // region cone_wire
        ShapeRegistry.add(id("cone_wire"), ShapeGenerator.generateConeWireframe()
                .pos(pos)
                .radius(1.5f)
                .height(3.0f)
                .segments(32)
                .axis(CircleLikeShape.CircleAxis.Y)
                .width(3)
                .color(Color.WHITE)
                .transform(t -> {
                    float time = gameTime();
                    t.setShapeWorldRotationDegrees(time * 3, 0, 0);

                    double f = (Math.sin(time * 0.1) + 1) / 2;
                    t.setSegment((int) (3 + f * 20));
                })
                .build(RenderHint.DYNAMIC));
        // endregion
    }

    static void cylinder(Vec3 pos) {
        // region cylinder
        ShapeRegistry.add(id("cylinder"), ShapeGenerator.generateCylinder()
                .pos(pos)
                .radius(1.0f)
                .height(2.5f)
                .segments(32)
                .axis(CircleLikeShape.CircleAxis.Z)
                .color(new Color(0, 150, 160, 190))
                .transform(t -> {
                    double offset = Math.sin(gameTime() * 0.05);

                    t.setShapeWorldPivot(pos.add(0, 0, offset));             // 前后
                    t.setShapeLocalPivot(new Vec3(offset * 2, 0, 0));        // 左右
                    t.setShapeMatrixPivot(new Vec3(0, offset * -1, 0));      // 上下，只影响画面
                })
                .build(RenderHint.DYNAMIC));
        // endregion
    }

    static void cylinder_wire(Vec3 pos) {
        // region cylinder_wire
        ShapeRegistry.add(id("cylinder_wire"), ShapeGenerator.generateCylinderWireframe()
                .pos(pos)
                .radius(1.2f)
                .height(3.0f)
                .segments(24)
                .axis(CircleLikeShape.CircleAxis.Z)
                .color(Color.WHITE)
                .transform(t -> t.setShapeWorldRotationDegrees(0, gameTime() * 3, 0))
                .build(RenderHint.DYNAMIC));
        // endregion
    }

    static void line(Vec3 pos) {
        // region line
        ShapeRegistry.add(id("line"), ShapeGenerator.generateLine()
                .start(pos.add(-2, -1, 0))
                .end(pos.add(2, 1, 0))
                .lineWidth(5.0f)
                .color(new Color(220, 0, 60))
                .transform(t -> {
                    // 起点固定，终点上下摆动
                    t.setStart(pos.add(-2, -1, 0));
                    t.setEnd(pos.add(2, 1 + Math.sin(gameTime() * 0.1), 0));
                })
                .build(RenderHint.DYNAMIC));
        // endregion
    }

    static void strip_line(Vec3 pos) {
        // region strip_line
        ShapeRegistry.add(id("strip_line"), ShapeGenerator.generateStripLine()
                .vertexes(spiral(pos, 0))
                .lineWidth(4.0f)
                .color(new Color(90, 0, 220))
                .transform(t -> ((StripLineShape) t.getShape())
                        .setVertexes(spiral(pos, gameTime() * 0.05f)))
                .build(RenderHint.DYNAMIC));
        // endregion
    }

    // region spiral
    static List<Vec3> spiral(Vec3 center, float offset) {
        List<Vec3> points = new ArrayList<>();
        for (int i = 0; i <= 100; i++) {
            float progress = i / 100f;
            double angle = progress * 10 * Math.PI + offset;
            points.add(center.add(1.5 * Math.cos(angle), progress * 3 - 1.5, 1.5 * Math.sin(angle)));
        }
        return points;
    }
    // endregion

    static void box_face(Vec3 pos) {
        // region box_face
        ShapeRegistry.add(id("box_face"), ShapeGenerator.generateBoxFace()
                .pos(pos)
                .size(new Vec3(2, 2, 2))
                .construction(BoxShape.BoxConstructionType.CENTER_AND_DIMENSIONS)
                .color(new Color(0, 110, 255, 180))
                .transform(t -> {
                    float time = gameTime();
                    t.setShapeWorldRotationDegrees(time * 3, time * 3, 0);
                })
                .build(RenderHint.DYNAMIC));
        // endregion
    }

    static void box_growing(Vec3 pos) {
        // region box_growing
        ShapeRegistry.add(id("box_growing"), ShapeGenerator.generateBoxFace()
                .pos(pos)
                .size(new Vec3(1.5, 1.5, 1.5))
                .construction(BoxShape.BoxConstructionType.CENTER_AND_DIMENSIONS)
                .color(new Color(0, 160, 90, 180))
                .transform(t -> {
                    // 每 20 tick 切换一次尺寸，切换过程经过插值
                    boolean big = (int) (gameTime() / 20) % 2 == 0;
                    t.setDimension(big ? new Vec3(3, 3, 3) : new Vec3(1.5, 1.5, 1.5));
                })
                .build(RenderHint.DYNAMIC));

        ShapeRegistry.add(id("box_growing_target"), ShapeGenerator.generateBoxWireframe()
                .pos(pos)
                .size(new Vec3(3, 3, 3))
                .construction(BoxShape.BoxConstructionType.CENTER_AND_DIMENSIONS)
                .edgeWidth(2.0f)
                .color(Color.WHITE)
                .build(RenderHint.STATIC));
        // endregion
    }

    static void box_wire(Vec3 pos) {
        // region box_wire
        ShapeRegistry.add(id("box_wire"), ShapeGenerator.generateBoxWireframe()
                .aabb(pos.add(-1.3, -1.3, -1.3), pos.add(1.3, 1.3, 1.3))
                .construction(BoxShape.BoxConstructionType.CORNERS)
                .edgeWidth(3.0f)
                .color(new Color(220, 0, 60))
                .transform(t -> t.setShapeWorldRotationDegrees(0, gameTime() * 3, 0))
                .build(RenderHint.DYNAMIC));
        // endregion
    }

    static void wireframed_box(Vec3 pos) {
        // region wireframed_box
        ShapeRegistry.add(id("wireframed_box"), ShapeGenerator.generateWireframedBox()
                .aabb(pos.add(-1.3, -1.3, -1.3), pos.add(1.3, 1.3, 1.3))
                .construction(BoxShape.BoxConstructionType.CORNERS)
                .color(new Color(255, 170, 0, 150))
                .edgeColor(Color.WHITE)
                .edgeWidth(2.0f)
                .seeThrough(false)
                .lineSeeThrough(false)
                .transform(t -> {
                    float time = gameTime();
                    t.setShapeWorldRotationDegrees(time * 3, time * 3, 0);
                })
                .build(RenderHint.DYNAMIC));
        // endregion
    }

    static void text_billboard(Vec3 pos) {
        // region text_billboard
        ShapeRegistry.add(id("text_billboard"), ShapeGenerator.generateText()
                .pos(pos)
                .billBoardMode(TextShape.BillBoardMode.ALL)    // 总是面向玩家
                .seeThrough(true)
                .shadow(true)
                .outline(true)
                .texts("§b§l!TEST!", "§e你好", "§aAWA", "§dBillBoardMode.ALL")
                .transform(t -> t.setShapeMatrixPivot(
                        new Vec3(0, Math.sin(gameTime() * 0.1) * 0.3, 0)))
                .build());
        // endregion
    }

    static void text_lines(Vec3 pos) {
        // region text_lines
        TextShape label = ShapeGenerator.generateText()
                .pos(pos)
                .billBoardMode(TextShape.BillBoardMode.ALL)
                .addText("普通文本", Color.CYAN)
                .addText(Component.translatable("block.minecraft.stone"), Color.YELLOW)
                .addText(Component.literal("带样式的文本")
                        .withStyle(ChatFormatting.RED, ChatFormatting.BOLD))
                .build();
        ShapeRegistry.add(id("text_lines"), label);
        // endregion
    }

    static void block(Vec3 pos) {
        // region block
        ShapeRegistry.add(id("block"), ShapeGenerator.generateBlock()
                .pos(pos)
                .block(Blocks.DIAMOND_ORE.defaultBlockState())
                .light(240)    // 完全亮度
                .build());
        // endregion
    }

    static void item(Vec3 pos) {
        // region item
        ShapeRegistry.add(id("item"), ShapeGenerator.generateItem()
                .pos(pos)
                .itemStack(Items.DIAMOND_SWORD.getDefaultInstance())
                .displayMode(ItemDisplayContext.FIXED)
                .light(240)
                .transform(t -> t.setShapeWorldRotationDegrees(0, gameTime() * 6, 0))
                .build());
        // endregion
    }

    static void entity(Vec3 pos) {
        // region entity
        EntityShape shape = ShapeGenerator.generateEntity()
                .pos(pos)
                .entity(Minecraft.getInstance().player)
                .light(240)
                .transform(t -> t.setShapeWorldRotationDegrees(0, gameTime() * 6, 0))
                .build();
        ShapeRegistry.add(id("entity"), shape);
        // endregion
    }

    static void measure(Vec3 pos) {
        // region measure
        Player player = Minecraft.getInstance().player;

        Shape anchor1 = ShapeGenerator.generateSphere()
                .pos(pos.add(-1.2, 0, 0))
                .radius(0.25f)
                .segments(16)
                .color(new Color(0, 0, 255, 200))
                .transform(t -> handleMouseGrab(player, t.getShape(), t))
                .build(RenderHint.DYNAMIC);
        Shape anchor2 = ShapeGenerator.generateSphere()
                .pos(pos.add(1, 0, 0))
                .radius(0.25f)
                .segments(16)
                .color(new Color(255, 0, 0, 200))
                .transform(t -> handleMouseGrab(player, t.getShape(), t))
                .build(RenderHint.DYNAMIC);

        Shape line = ShapeGenerator.generateLine()
                .start(anchor1.getTransformer().getShapeWorldPivot(false))
                .end(anchor2.getTransformer().getShapeWorldPivot(false))
                .lineWidth(3.0f)
                .color(Color.WHITE)
                .transform(t -> {
                    LineShape shape = (LineShape) t.getShape();
                    shape.forceSetStart(anchor1.getTransformer().getShapeWorldPivot(false));
                    shape.forceSetEnd(anchor2.getTransformer().getShapeWorldPivot(false));
                })
                .build(RenderHint.DYNAMIC);

        Shape label = ShapeGenerator.generateText()
                .pos(pos)
                .billBoardMode(TextShape.BillBoardMode.ALL)
                .seeThrough(true)
                .texts("-")
                .transform(t -> {
                    Vec3 start = anchor1.getTransformer().getWorldPivot();
                    Vec3 end = anchor2.getTransformer().getWorldPivot();
                    t.setShapeWorldPivot(start.add(end).scale(0.5).add(0, 0.5, 0));
                    t.world.syncLastToTarget();
                    ((TextShape) t.getShape()).setText(0,
                            String.format("Distance: %.2f", start.distanceTo(end)));
                })
                .build();

        ShapeRegistry.add(id("measure/anchor1"), anchor1);
        ShapeRegistry.add(id("measure/anchor2"), anchor2);
        ShapeRegistry.add(id("measure/line"), line);
        label.forceSetWorldScale(new Vec3(3, 3, 3));    // 放大文字
        ShapeRegistry.add(id("measure/label"), label);
        // endregion
    }

    // region handle_mouse_grab
    static void handleMouseGrab(Player player, Shape shape, DefaultTransformer transformer) {
        // 26.4 起改用 Minecraft.getInstance().options.keyAttack.isDown()
        boolean pressed = Minecraft.getInstance().mouseHandler.isLeftPressed();
        boolean holding = shape.getCustomData("isHolding", false);

        if (!pressed) {
            if (holding) {
                shape.putCustomData("isHolding", false);
                shape.setBaseColor(shape.getCustomData("color", Color.WHITE));
            }
            return;
        }

        Vec3 eye = player.getEyePosition(transformer.getTickDelta());
        if (!holding) {
            if (!shape.isPlayerLookingAt().hit) return;
            // 开始抓取：记下距离和原来的颜色
            shape.putCustomData("isHolding", true);
            shape.putCustomData("color", shape.getBaseColor());
            shape.putCustomData("distance", transformer.getShapeWorldPivot(true).distanceTo(eye));
            shape.setBaseColor(new Color(255, 255, 255, 200));
        }

        // 抓取中：保持距离，移动到视线方向
        double distance = shape.getCustomData("distance", 4.0);
        transformer.setShapeWorldPivot(eye.add(player.getLookAngle().scale(distance)));
        transformer.world.position.syncLastToTarget();
    }
    // endregion

    // region ticker_helpers
    // 形状自己的计时器
    static int nextTick(Shape shape) {
        int tick = shape.getCustomData("ticks", 0) + 1;
        shape.putCustomData("ticks", tick);
        return tick;
    }

    // 在 0 与 length 之间往返
    static double pingPong(int tick, double speed, double length) {
        double d = (tick * speed) % (2 * length);
        return d <= length ? d : 2 * length - d;
    }
    // endregion

    static void ticker_smooth(Vec3 pos) {
        // region ticker_smooth
        ShapeRegistry.add(id("ticker_smooth"), ShapeGenerator.generateBoxFace()
                .pos(pos.add(-3, 0, 0))
                .size(new Vec3(1, 1, 1))
                .construction(BoxShape.BoxConstructionType.CENTER_AND_DIMENSIONS)
                .color(new Color(0, 110, 255, 200))
                .ticker(s -> s.setWorldPosition(
                        pos.add(pingPong(nextTick(s), 0.2, 6) - 3, 0, 0)))
                .build(RenderHint.DYNAMIC));
        // endregion
    }

    static void ticker_static(Vec3 pos) {
        // region ticker_static
        ShapeRegistry.add(id("ticker_static"), ShapeGenerator.generateBoxFace()
                .pos(pos.add(-3, 0, 0))
                .size(new Vec3(1, 1, 1))
                .construction(BoxShape.BoxConstructionType.CENTER_AND_DIMENSIONS)
                .color(new Color(255, 120, 0, 200))
                .ticker(s -> {
                    int tick = nextTick(s);
                    if (tick % 10 == 0) {     // 每 10 tick 跳一格
                        s.setWorldPosition(pos.add(pingPong(tick / 10, 1, 6) - 3, 0, 0));
                    }
                })
                .build(RenderHint.STATIC));
        // endregion
    }

    static void ticker_stopping(Vec3 pos) {
        // region ticker_stopping
        Consumer<Shape> move = s -> s.setWorldPosition(
                pos.add(pingPong(nextTick(s), 0.2, 6) - 3, 0, 0));

        Shape box = ShapeGenerator.generateBoxFace()
                .pos(pos.add(-3, 0, 0))
                .size(new Vec3(1, 1, 1))
                .construction(BoxShape.BoxConstructionType.CENTER_AND_DIMENSIONS)
                .color(new Color(0, 160, 70, 200))
                .ticker(move)
                .build(RenderHint.DYNAMIC);
        ShapeRegistry.add(id("ticker_stopping"), box);

        // 文字用自己的 ticker 每 20 tick 切换一次方块的状态
        TextShape label = ShapeGenerator.generateText()
                .pos(pos.add(0, 1.6, 0))
                .billBoardMode(TextShape.BillBoardMode.ALL)
                .texts("ticker running")
                .ticker(s -> {
                    int tick = nextTick(s);
                    if (tick % 20 != 0) return;
                    boolean stop = (tick / 20) % 2 == 1;
                    box.setTicker(stop ? null : move);
                    ((TextShape) s).setText(0, stop ? "setTicker(null)" : "ticker running");
                })
                .build();
        label.forceSetWorldScale(new Vec3(3, 3, 3));
        ShapeRegistry.add(id("ticker_stopping_label"), label);
        // endregion
    }

    static void draw_scope(Vec3 pos) {
        // region draw_scope
        Shape text = ShapeGenerator.generateText()
                .pos(pos.add(-3, 0.5, 0))
                .billBoardMode(TextShape.BillBoardMode.ALL)
                .addText("own draw", Color.CYAN)
                .build();
        Shape item = ShapeGenerator.generateItem()
                .pos(pos.add(-1, 0.5, 0))
                .itemStack(Items.DIAMOND_SWORD.getDefaultInstance())
                .light(240)
                .build();
        Shape block = ShapeGenerator.generateBlock()
                .pos(pos.add(0.5, 0, 0))
                .block(Blocks.CHEST.defaultBlockState())
                .light(240)
                .build();
        Shape entity = ShapeGenerator.generateEntity()
                .pos(pos.add(3, -0.5, 0))
                .entity(Minecraft.getInstance().player)
                .light(240)
                .build();

        text.setDrawScope((shape, draw) -> {
            // 绘制前：切换到自己的渲染目标等
            try {
                draw.run();
            } finally {
                // 绘制后：恢复原样
            }
        });
        item.setDrawScope(DrawScope.DIRECT);
        block.setDrawScope(DrawScope.DIRECT);
        entity.setDrawScope(DrawScope.DIRECT);

        text.forceSetWorldScale(new Vec3(3, 3, 3));
        ShapeRegistry.add(id("draw_scope/text"), text);
        ShapeRegistry.add(id("draw_scope/item"), item);
        ShapeRegistry.add(id("draw_scope/block"), block);
        ShapeRegistry.add(id("draw_scope/entity"), entity);
        // endregion
    }

    static void transform_layers(Vec3 pos) {
        // region transform_layers
        // world 旋转：形状绕世界位置公转，因为 local 让它偏离了中心
        ShapeRegistry.add(id("layers/world"), cube(pos.add(-3.5, 0, 0), t -> {
            t.setShapeLocalPivot(new Vec3(1, 0, 0));
            t.setShapeWorldRotationDegrees(0, gameTime() * 3, 0);
        }));

        // local 旋转：先偏移，再在偏移后的位置自转
        ShapeRegistry.add(id("layers/local"), cube(pos, t -> {
            t.setShapeLocalPivot(new Vec3(1, 0, 0));
            t.setShapeLocalRotationDegrees(0, gameTime() * 3, 0);
        }));

        // matrix 偏移：只移动画面，视线检测仍在原来的位置
        ShapeRegistry.add(id("layers/matrix"), cube(pos.add(3.5, 0, 0), t ->
                t.setShapeMatrixPivot(new Vec3(0, Math.sin(gameTime() * Math.PI / 30) * 0.6, 0))));
        // endregion
        String[] names = {"world", "local", "matrix"};
        for (int i = 0; i < names.length; i++) {
            Vec3 center = pos.add((i - 1) * 3.5, 0, 0);
            ShapeRegistry.add(id("layers/center" + i), ShapeGenerator.generateSphere().pos(center).radius(0.12f)
                    .color(Color.WHITE).seeThrough(true).build(RenderHint.STATIC));
            TextShape label = ShapeGenerator.generateText().pos(center.add(0, 1.5, 0))
                    .billBoardMode(TextShape.BillBoardMode.ALL).texts(names[i]).build();
            label.forceSetWorldScale(new Vec3(3, 3, 3));
            ShapeRegistry.add(id("layers/label" + i), label);
        }
    }

    // region cube
    static Shape cube(Vec3 pos, Consumer<BoxTransformer> transform) {
        return ShapeGenerator.generateBoxFace().pos(pos).size(new Vec3(0.9, 0.9, 0.9))
                .construction(BoxShape.BoxConstructionType.CENTER_AND_DIMENSIONS)
                .color(new Color(0, 110, 255, 190)).transform(transform).build(RenderHint.DYNAMIC);
    }
    // endregion

    // region custom_quad
    public static class CustomQuadShape extends Shape {

        public CustomQuadShape(RenderHint hint, Consumer<DefaultTransformer> transform,
                               Color color, Vec3 center, boolean seeThrough) {
            super(hint, transform, color, center, seeThrough);
            generateRawGeometry(false);
        }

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
    // endregion

    static void quad(Vec3 pos) {
        Shape quad = new CustomQuadShape(RenderHint.DYNAMIC, t -> {}, Color.ORANGE, pos, false);
        quad.forceSetWorldScale(new Vec3(3, 3, 3));
        ShapeRegistry.add(id("quad"), quad);
    }

    // region custom_grid
    public static class CustomGridShape extends Shape implements DrawableLine {

        private final int cells;
        private final float width;

        public CustomGridShape(RenderHint hint, Consumer<DefaultTransformer> transform,
                               Color color, Vec3 center, int cells, float width) {
            super(hint, transform, color, center, false);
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
    // endregion

    static void grid(Vec3 pos) {
        ShapeRegistry.add(id("grid"), new CustomGridShape(RenderHint.DYNAMIC, t -> {}, new Color(90, 0, 220), pos, 6, 3));
    }

    static void hero(Vec3 pos) {
        ShapeRegistry.add(id("hero/box"), ShapeGenerator.generateWireframedBox()
                .aabb(pos.add(-4.6, -1, -1), pos.add(-2.6, 1, 1)).construction(BoxShape.BoxConstructionType.CORNERS)
                .color(new Color(0, 110, 255, 150)).edgeColor(Color.WHITE).edgeWidth(2)
                .transform(t -> t.setShapeWorldRotationDegrees(25, 35, 0)).build(RenderHint.DYNAMIC));
        ShapeRegistry.add(id("hero/monkey"), ShapeGenerator.generateObjModel()
                .pos(pos).model(Compat.id("ryansrenderingkit", "models/monkey.obj")).color(new Color(255, 120, 0, 210))
                .transform(t -> t.setShapeWorldRotationDegrees(0, 20, 0)).build(RenderHint.DYNAMIC));
        ShapeRegistry.add(id("hero/cone"), ShapeGenerator.generateConeWireframe()
                .pos(pos.add(3.6, 0, 0)).radius(1.1f).height(2.2f).segments(16).axis(CircleLikeShape.CircleAxis.Y).width(3)
                .color(Color.WHITE).transform(t -> t.setShapeWorldRotationDegrees(-20, 0, 15)).build(RenderHint.DYNAMIC));
        Shape title = ShapeGenerator.generateText().pos(pos.add(0, 2, 0))
                .billBoardMode(TextShape.BillBoardMode.ALL).texts("Ryan's Rendering Kit").build();
        title.forceSetWorldScale(new Vec3(6, 6, 6));
        ShapeRegistry.add(id("hero/text"), title);
    }
}
