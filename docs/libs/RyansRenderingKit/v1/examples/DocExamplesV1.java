package ml.mypals.ryansrenderingkit.docs.v1;

import ml.mypals.ryansrenderingkit.builders.shapeBuilders.ShapeGenerator;
import ml.mypals.ryansrenderingkit.builders.vertexBuilders.VertexBuilder;
import ml.mypals.ryansrenderingkit.shape.Shape;
import ml.mypals.ryansrenderingkit.shape.basics.CircleLikeShape;
import ml.mypals.ryansrenderingkit.shape.basics.tags.DrawableLine;
import ml.mypals.ryansrenderingkit.shape.box.BoxShape;
import ml.mypals.ryansrenderingkit.shape.line.LineShape;
import ml.mypals.ryansrenderingkit.shape.line.StripLineShape;
import ml.mypals.ryansrenderingkit.shape.minecraftBuiltIn.EntityShape;
import ml.mypals.ryansrenderingkit.shape.minecraftBuiltIn.TextShape;
import ml.mypals.ryansrenderingkit.shape.round.SphereShape;
import ml.mypals.ryansrenderingkit.shapeManagers.ShapeManagers;
import ml.mypals.ryansrenderingkit.shapeManagers.VertexBuilderGetter;
import ml.mypals.ryansrenderingkit.transform.shapeTransformers.DefaultTransformer;
import net.minecraft.client.Minecraft;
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

/** 1.x 文档里的示例代码，页面按 region 引用。对照 1.3.0 编译检查。 */
public final class DocExamplesV1 {
    private DocExamplesV1() {
    }

    // region helpers
    static Identifier id(String name) {
        // 1.21.10 及以下，Identifier 叫 ResourceLocation；1.20.6 及以下用 new ResourceLocation(namespace, path)
        return Identifier.fromNamespaceAndPath("my_mod", "examples/" + name);
    }

    static float gameTime() {
        return Minecraft.getInstance().level.getGameTime();
    }
    // endregion

    static void quickstart_sphere(Vec3 pos) {
        // region quickstart_sphere
        SphereShape coolSphere = ShapeGenerator.generateSphere()
                .pos(new Vec3(100, 70, 100))
                .radius(2.5f)
                .color(Color.BLUE)
                .transform(t -> t.setShapeWorldRotationDegrees(0, gameTime() * 3, 0))
                .build(Shape.RenderingType.BATCH);

        ShapeManagers.addShape(id("cool_sphere"), coolSphere);
        // endregion
    }

    static void face_circle(Vec3 pos) {
        // region face_circle
        ShapeManagers.addShape(id("face_circle"), ShapeGenerator.generateFaceCircle()
                .pos(pos)
                .radius(2.0f)
                .segments(64)
                .axis(CircleLikeShape.CircleAxis.Y)
                .color(new Color(255, 170, 0, 180))
                .build(Shape.RenderingType.BUFFERED));
        // endregion
    }

    static void line_circle(Vec3 pos) {
        // region line_circle
        ShapeManagers.addShape(id("line_circle"), ShapeGenerator.generateLineCircle()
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
                .build(Shape.RenderingType.BATCH));
        // endregion
    }

    static void sphere(Vec3 pos) {
        // region sphere
        ShapeManagers.addShape(id("sphere"), ShapeGenerator.generateSphere()
                .pos(pos.add(-2.5, 0, 0))
                .radius(1.5f)
                .segments(32)
                .color(new Color(255, 60, 90, 170))
                .seeThrough(true)     // 隔着方块也能看到
                .build(Shape.RenderingType.BUFFERED));

        ShapeManagers.addShape(id("sphere_normal"), ShapeGenerator.generateSphere()
                .pos(pos.add(2.5, 0, 0))
                .radius(1.5f)
                .segments(32)
                .color(new Color(255, 60, 90, 170))
                .seeThrough(false)    // 被方块挡住的部分不可见
                .build(Shape.RenderingType.BUFFERED));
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
                .build(Shape.RenderingType.BATCH);

        Shape earth = ShapeGenerator.generateSphere()
                .pos(new Vec3(6, 0, 0))          // 相对父形状的位置
                .radius(1.0f)
                .segments(5)
                .color(new Color(0, 120, 255, 220))
                .transform(t -> t.setShapeWorldRotationDegrees(0, gameTime() * 6, 0))
                .build(Shape.RenderingType.BATCH);

        Shape moon = ShapeGenerator.generateSphere()
                .pos(new Vec3(2.5, 0, 0))
                .radius(0.4f)
                .segments(5)
                .color(new Color(255, 0, 251, 220))
                .build(Shape.RenderingType.BATCH);

        sun.addChild(earth);
        earth.addChild(moon);

        // 子形状也要各自加入，才会被绘制
        ShapeManagers.addShape(id("family/sun"), sun);
        ShapeManagers.addShape(id("family/earth"), earth);
        ShapeManagers.addShape(id("family/moon"), moon);
        // endregion
    }

    static void obj_model(Vec3 pos) {
        // region obj_model
        ShapeManagers.addShape(id("obj_model"), ShapeGenerator.generateObjModel()
                .pos(pos)
                .model(Identifier.fromNamespaceAndPath("ryansrenderingkit", "models/monkey.obj"))
                .transform(t -> {
                    t.setShapeWorldRotationDegrees(0, gameTime() * 5, 0);

                    Shape shape = t.getShape();
                    shape.setBaseColor(shape.isPlayerLookingAt().hit
                            ? new Color(255, 0, 72, 180)     // 被看着时变红
                            : new Color(0, 160, 70, 180));
                })
                .build(Shape.RenderingType.BATCH));
        // endregion
    }

    static void obj_outline(Vec3 pos) {
        // region obj_outline
        ShapeManagers.addShape(id("obj_outline"), ShapeGenerator.generateObjModelOutline()
                .pos(pos)
                .model(Identifier.fromNamespaceAndPath("ryansrenderingkit", "models/monkey.obj"))
                .lineWidth(2.0f)
                .color(new Color(0, 60, 160))
                .transform(t -> t.setShapeWorldRotationDegrees(0, gameTime() * 5, 0))
                .build(Shape.RenderingType.BATCH));
        // endregion
    }

    static void cone(Vec3 pos) {
        // region cone
        ShapeManagers.addShape(id("cone"), ShapeGenerator.generateCone()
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
                .build(Shape.RenderingType.BATCH));
        // endregion
    }

    static void cone_wire(Vec3 pos) {
        // region cone_wire
        ShapeManagers.addShape(id("cone_wire"), ShapeGenerator.generateConeWireframe()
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
                .build(Shape.RenderingType.BATCH));
        // endregion
    }

    static void cylinder(Vec3 pos) {
        // region cylinder
        ShapeManagers.addShape(id("cylinder"), ShapeGenerator.generateCylinder()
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
                .build(Shape.RenderingType.BATCH));
        // endregion
    }

    static void cylinder_wire(Vec3 pos) {
        // region cylinder_wire
        ShapeManagers.addShape(id("cylinder_wire"), ShapeGenerator.generateCylinderWireframe()
                .pos(pos)
                .radius(1.2f)
                .height(3.0f)
                .segments(24)
                .axis(CircleLikeShape.CircleAxis.Z)
                .color(Color.WHITE)
                .transform(t -> t.setShapeWorldRotationDegrees(0, gameTime() * 3, 0))
                .build(Shape.RenderingType.BATCH));
        // endregion
    }

    static void line(Vec3 pos) {
        // region line
        ShapeManagers.addShape(id("line"), ShapeGenerator.generateLine()
                .start(pos.add(-2, -1, 0))
                .end(pos.add(2, 1, 0))
                .lineWidth(5.0f)
                .color(new Color(220, 0, 60))
                .transform(t -> {
                    // 起点固定，终点上下摆动
                    t.setStart(pos.add(-2, -1, 0));
                    t.setEnd(pos.add(2, 1 + Math.sin(gameTime() * 0.1), 0));
                })
                .build(Shape.RenderingType.BATCH));
        // endregion
    }

    static void strip_line(Vec3 pos) {
        // region strip_line
        ShapeManagers.addShape(id("strip_line"), ShapeGenerator.generateStripLine()
                .vertexes(spiral(pos, 0))
                .lineWidth(4.0f)
                .color(new Color(90, 0, 220))
                .transform(t -> ((StripLineShape) t.getShape())
                        .setVertexes(spiral(pos, gameTime() * 0.05f)))
                .build(Shape.RenderingType.BATCH));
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
        ShapeManagers.addShape(id("box_face"), ShapeGenerator.generateBoxFace()
                .pos(pos)
                .size(new Vec3(2, 2, 2))
                .construction(BoxShape.BoxConstructionType.CENTER_AND_DIMENSIONS)
                .color(new Color(0, 110, 255, 180))
                .transform(t -> {
                    float time = gameTime();
                    t.setShapeWorldRotationDegrees(time * 3, time * 3, 0);
                })
                .build(Shape.RenderingType.BATCH));
        // endregion
    }

    static void box_wire(Vec3 pos) {
        // region box_wire
        ShapeManagers.addShape(id("box_wire"), ShapeGenerator.generateBoxWireframe()
                .aabb(pos.add(-1.3, -1.3, -1.3), pos.add(1.3, 1.3, 1.3))
                .construction(BoxShape.BoxConstructionType.CORNERS)
                .edgeWidth(3.0f)
                .color(new Color(220, 0, 60))
                .transform(t -> t.setShapeWorldRotationDegrees(0, gameTime() * 3, 0))
                .build(Shape.RenderingType.BATCH));
        // endregion
    }

    static void wireframed_box(Vec3 pos) {
        // region wireframed_box
        ShapeManagers.addShape(id("wireframed_box"), ShapeGenerator.generateWireframedBox()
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
                .build(Shape.RenderingType.BATCH));
        // endregion
    }

    static void text_billboard(Vec3 pos) {
        // region text_billboard
        ShapeManagers.addShape(id("text_billboard"), ShapeGenerator.generateText()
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

    static void block(Vec3 pos) {
        // region block
        ShapeManagers.addShape(id("block"), ShapeGenerator.generateBlock()
                .pos(pos)
                .block(Blocks.DIAMOND_ORE.defaultBlockState())
                .light(240)    // 完全亮度
                .build());
        // endregion
    }

    static void item(Vec3 pos) {
        // region item
        ShapeManagers.addShape(id("item"), ShapeGenerator.generateItem()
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
        ShapeManagers.addShape(id("entity"), shape);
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
                .build(Shape.RenderingType.BATCH);
        Shape anchor2 = ShapeGenerator.generateSphere()
                .pos(pos.add(1, 0, 0))
                .radius(0.25f)
                .segments(16)
                .color(new Color(255, 0, 0, 200))
                .transform(t -> handleMouseGrab(player, t.getShape(), t))
                .build(Shape.RenderingType.BATCH);

        Shape line = ShapeGenerator.generateLine()
                .start(anchor1.transformer.getShapeWorldPivot(false))
                .end(anchor2.transformer.getShapeWorldPivot(false))
                .lineWidth(3.0f)
                .color(Color.WHITE)
                .transform(t -> {
                    LineShape shape = (LineShape) t.getShape();
                    shape.forceSetStart(anchor1.transformer.getShapeWorldPivot(false));
                    shape.forceSetEnd(anchor2.transformer.getShapeWorldPivot(false));
                })
                .build(Shape.RenderingType.BATCH);

        Shape label = ShapeGenerator.generateText()
                .pos(pos)
                .billBoardMode(TextShape.BillBoardMode.ALL)
                .seeThrough(true)
                .texts("-")
                .transform(t -> {
                    Vec3 start = anchor1.transformer.getWorldPivot();
                    Vec3 end = anchor2.transformer.getWorldPivot();
                    t.setShapeWorldPivot(start.add(end).scale(0.5).add(0, 0.5, 0));
                    t.world.syncLastToTarget();
                    ((TextShape) t.getShape()).setText(0,
                            String.format("Distance: %.2f", start.distanceTo(end)));
                })
                .build();

        ShapeManagers.addShape(id("measure/anchor1"), anchor1);
        ShapeManagers.addShape(id("measure/anchor2"), anchor2);
        ShapeManagers.addShape(id("measure/line"), line);
        label.forceSetWorldScale(new Vec3(3, 3, 3));    // 放大文字
        ShapeManagers.addShape(id("measure/label"), label);
        // endregion
    }

    // region handle_mouse_grab
    static void handleMouseGrab(Player player, Shape shape, DefaultTransformer transformer) {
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

    // region custom_quad
    public static class CustomQuadShape extends Shape {

        public CustomQuadShape(Shape.RenderingType type, Consumer<DefaultTransformer> transform,
                               Color color, Vec3 center, boolean seeThrough) {
            super(type, transform, color, center, seeThrough);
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

    // region custom_grid
    public static class CustomGridShape extends Shape implements DrawableLine {

        private final int cells;
        private final float width;

        public CustomGridShape(Shape.RenderingType type, Consumer<DefaultTransformer> transform,
                               Color color, Vec3 center, int cells, float width) {
            super(type, transform, color, center, false);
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
            builder.putColor(getBaseColor());
            for (int i = 0; i + 1 < indexBuffer.length; i += 2) {
                Vec3 a = modelVertexes.get(indexBuffer[i]);
                Vec3 b = modelVertexes.get(indexBuffer[i + 1]);
                Vec3 normal = b.subtract(a).normalize();
                builder.putVertex(a, normal, width);
                builder.putVertex(b, normal, width);
            }
        }
    }
    // endregion

    static void custom_register(Vec3 pos) {
        // region custom_register
        // 每个类注册一次，在本库初始化之后、第一次 addShape 之前
        VertexBuilderGetter.registerShapeBuilder(CustomQuadShape.class, ShapeManagers.TRIANGLES_SHAPE_MANAGER);
        VertexBuilderGetter.registerShapeBuilder(CustomGridShape.class, ShapeManagers.LINES_SHAPE_MANAGER);

        ShapeManagers.addShape(id("quad"),
                new CustomQuadShape(Shape.RenderingType.BATCH, t -> {}, Color.ORANGE, pos, false));
        // endregion
    }

    static void quickstart_use(SphereShape coolSphere) {
        // region quickstart_use
        coolSphere.setWorldPosition(new Vec3(0, 80, 0));
        coolSphere.setBaseColor(new Color(255, 0, 0, 128));
        coolSphere.putCustomData("isHolding", true);
        boolean holding = coolSphere.getCustomData("isHolding", false);    // 第二个参数为默认值
        // endregion
    }

    static void quickstart_remove(SphereShape coolSphere) {
        // region quickstart_remove
        coolSphere.discard();                                  // 通过形状实例，子形状一起移除
        ShapeManagers.removeShape(id("cool_sphere"));          // 通过 ID
        ShapeManagers.removeShapes(id("solar"));               // 移除 ID 以此开头的所有形状
        // endregion
    }
}
