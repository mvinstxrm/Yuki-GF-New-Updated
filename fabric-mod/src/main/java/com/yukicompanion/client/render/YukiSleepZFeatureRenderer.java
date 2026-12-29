package com.yukicompanion.client.render;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.render.OverlayTexture;
import net.minecraft.client.render.RenderLayer;
import net.minecraft.client.render.VertexConsumer;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.entity.feature.FeatureRenderer;
import net.minecraft.client.render.entity.feature.FeatureRendererContext;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.MathHelper;
import net.minecraft.util.math.RotationAxis;
import org.joml.Matrix3f;
import org.joml.Matrix4f;

/**
 * Renders animated floating "Z" billboard glyphs rising above a sleeping companion's head.
 */
public class YukiSleepZFeatureRenderer extends FeatureRenderer<YukiEntity, YukiEntityModel> {
    private static final Identifier SLEEP_Z_TEX = new Identifier(
            YukiCompanionMod.MOD_ID, "textures/particle/sleep_z.png");
    private static final int Z_COUNT = 3;

    public YukiSleepZFeatureRenderer(FeatureRendererContext<YukiEntity, YukiEntityModel> context) {
        super(context);
    }

    @Override
    public void render(MatrixStack matrices, VertexConsumerProvider vertexConsumers, int light,
                       YukiEntity entity, float limbAngle, float limbDistance,
                       float tickDelta, float animationProgress, float headYaw, float headPitch) {
        if (entity.getBedMode() != YukiEntity.BED_SLEEP) return;

        VertexConsumer consumer = vertexConsumers.getBuffer(RenderLayer.getEntityTranslucent(SLEEP_Z_TEX));
        float tBase = animationProgress / 20.0F;
        int fullLight = 0xF000F0;

        for (int i = 0; i < Z_COUNT; i++) {
            float cycle = (tBase * 0.42F + i / (float) Z_COUNT) % 1.0F;
            float riseY = 0.88F + cycle * 0.72F;
            float swayX = MathHelper.sin(tBase * 1.8F + i * 2.1F) * (0.06F + cycle * 0.08F);
            float driftZ = -0.58F + MathHelper.cos(tBase * 1.3F + i * 1.7F) * 0.05F;
            float size = (0.065F + cycle * 0.085F);
            float fadeIn = MathHelper.clamp(cycle / 0.18F, 0.0F, 1.0F);
            float fadeOut = MathHelper.clamp((1.0F - cycle) / 0.25F, 0.0F, 1.0F);
            int alpha = Math.round(235.0F * fadeIn * fadeOut);
            if (alpha <= 4) continue;

            matrices.push();
            this.getContextModel().applyRootToThreeSpace(matrices);
            matrices.translate(swayX, riseY, driftZ);
            // Restore world orientation (canceling LivingEntityRenderer's R_y(180 - bodyYaw) * R_y(180) = R_y(-bodyYaw))
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(entity.bodyYaw));
            matrices.multiply(MinecraftClient.getInstance().getEntityRenderDispatcher().getRotation());
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(MathHelper.sin(tBase * 2.0F + i) * 10.0F));

            Matrix4f posMat = matrices.peek().getPositionMatrix();
            Matrix3f normMat = matrices.peek().getNormalMatrix();

            consumer.vertex(posMat, -size, -size, 0.0F).color(255, 255, 255, alpha)
                    .texture(0.0F, 1.0F).overlay(OverlayTexture.DEFAULT_UV).light(fullLight)
                    .normal(normMat, 0.0F, 0.0F, 1.0F).next();
            consumer.vertex(posMat, size, -size, 0.0F).color(255, 255, 255, alpha)
                    .texture(1.0F, 1.0F).overlay(OverlayTexture.DEFAULT_UV).light(fullLight)
                    .normal(normMat, 0.0F, 0.0F, 1.0F).next();
            consumer.vertex(posMat, size, size, 0.0F).color(255, 255, 255, alpha)
                    .texture(1.0F, 0.0F).overlay(OverlayTexture.DEFAULT_UV).light(fullLight)
                    .normal(normMat, 0.0F, 0.0F, 1.0F).next();
            consumer.vertex(posMat, -size, size, 0.0F).color(255, 255, 255, alpha)
                    .texture(0.0F, 0.0F).overlay(OverlayTexture.DEFAULT_UV).light(fullLight)
                    .normal(normMat, 0.0F, 0.0F, 1.0F).next();

            matrices.pop();
        }
    }
}
