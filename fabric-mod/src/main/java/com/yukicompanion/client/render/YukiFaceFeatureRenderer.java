package com.yukicompanion.client.render;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.OverlayTexture;
import net.minecraft.client.render.RenderLayer;
import net.minecraft.client.render.VertexConsumer;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.entity.feature.FeatureRenderer;
import net.minecraft.client.render.entity.feature.FeatureRendererContext;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.util.Identifier;
import org.joml.Matrix3f;
import org.joml.Matrix4f;

public class YukiFaceFeatureRenderer extends FeatureRenderer<YukiEntity, YukiEntityModel> {
    // [variant: 0=yuki, 1=sara, 2=hana, 3=luna][slot: 0=idle, 1=half, 2=closed, 3=happy, 4=combat, 5=shy, 6=hurt, 7=sleepy]
    private static final Identifier[][] FACES = {
            {
                    id("face_idle.png"), id("face_blink_half.png"), id("face_blink_closed.png"),
                    id("face_happy.png"), id("face_combat.png"), id("face_shy.png"),
                    id("face_hurt.png"), id("face_sleepy.png")
            },
            {
                    id("sara_face_idle.png"), id("sara_face_blink_half.png"), id("sara_face_blink_closed.png"),
                    id("sara_face_happy.png"), id("sara_face_combat.png"), id("sara_face_shy.png"),
                    id("sara_face_hurt.png"), id("sara_face_sleepy.png")
            },
            {
                    id("hana_face_idle.png"), id("hana_face_blink_half.png"), id("hana_face_blink_closed.png"),
                    id("hana_face_happy.png"), id("hana_face_combat.png"), id("hana_face_shy.png"),
                    id("hana_face_hurt.png"), id("hana_face_sleepy.png")
            },
            {
                    id("luna_face_idle.png"), id("luna_face_blink_half.png"), id("luna_face_blink_closed.png"),
                    id("luna_face_happy.png"), id("luna_face_combat.png"), id("luna_face_shy.png"),
                    id("luna_face_hurt.png"), id("luna_face_sleepy.png")
            }
    };

    public YukiFaceFeatureRenderer(FeatureRendererContext<YukiEntity, YukiEntityModel> context) {
        super(context);
    }

    private static Identifier id(String name) {
        return new Identifier(YukiCompanionMod.MOD_ID, "textures/entity/" + name);
    }

    private Identifier resolveFace(YukiEntity entity) {
        int v = Math.max(0, Math.min(3, entity.getVariantId()));
        Identifier[] set = FACES[v];
        if (entity.getBedMode() == YukiEntity.BED_SLEEP) {
            return set[2];
        }
        int expr = entity.getExpression();
        if (expr == YukiEntity.EXPR_HAPPY) return set[3];
        if (expr == YukiEntity.EXPR_COMBAT) return set[4];
        if (expr == YukiEntity.EXPR_SHY) return set[5];
        if (expr == YukiEntity.EXPR_HURT) return set[6];
        if (expr == YukiEntity.EXPR_SLEEPY) return set[7];

        int blink = entity.getBlinkPhase();
        if (blink == 1) return set[1];
        if (blink == 2) return set[2];
        return set[0];
    }

    @Override
    public void render(MatrixStack matrices, VertexConsumerProvider vertexConsumers, int light,
                       YukiEntity entity, float limbAngle, float limbDistance,
                       float tickDelta, float animationProgress, float headYaw, float headPitch) {
        YukiRigData rig = this.getContextModel().getRigData();
        if (!rig.valid) return;

        Identifier faceTex = resolveFace(entity);
        VertexConsumer consumer = vertexConsumers.getBuffer(RenderLayer.getEntityTranslucent(faceTex));
        int overlay = OverlayTexture.packUv(
                OverlayTexture.getU(0.0F),
                OverlayTexture.getV(entity.hurtTime > 0 || entity.deathTime > 0));

        matrices.push();
        this.getContextModel().transformToHead(matrices);

        Matrix4f posMat = matrices.peek().getPositionMatrix();
        Matrix3f normMat = matrices.peek().getNormalMatrix();

        // Upright Three.js head space: +X = screen right (u=1), -X = screen left (u=0), +Z = front
        float minX = rig.faceMinX;
        float maxX = rig.faceMaxX;
        float minY = rig.faceMinY;
        float maxY = rig.faceMaxY;
        float z = rig.faceZ + 0.0005F;

        consumer.vertex(posMat, minX, maxY, z).color(255, 255, 255, 255)
                .texture(0.0F, 0.0F).overlay(overlay).light(light)
                .normal(normMat, 0.0F, 0.0F, 1.0F).next();
        consumer.vertex(posMat, minX, minY, z).color(255, 255, 255, 255)
                .texture(0.0F, 1.0F).overlay(overlay).light(light)
                .normal(normMat, 0.0F, 0.0F, 1.0F).next();
        consumer.vertex(posMat, maxX, minY, z).color(255, 255, 255, 255)
                .texture(1.0F, 1.0F).overlay(overlay).light(light)
                .normal(normMat, 0.0F, 0.0F, 1.0F).next();
        consumer.vertex(posMat, maxX, maxY, z).color(255, 255, 255, 255)
                .texture(1.0F, 0.0F).overlay(overlay).light(light)
                .normal(normMat, 0.0F, 0.0F, 1.0F).next();

        matrices.pop();
    }
}
