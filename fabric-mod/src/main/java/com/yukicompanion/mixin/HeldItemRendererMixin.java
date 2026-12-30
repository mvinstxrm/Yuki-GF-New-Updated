package com.yukicompanion.mixin;

import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.network.AbstractClientPlayerEntity;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.item.HeldItemRenderer;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.item.ItemStack;
import net.minecraft.util.Arm;
import net.minecraft.util.Hand;
import net.minecraft.util.math.MathHelper;
import net.minecraft.util.math.RotationAxis;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Renders smooth animated player arms in first-person view for all 5 looping interactions:
 * Hug (slow warm embrace), Headpat (slow gentle pat), Spank (crisp 36-tick tap),
 * Squeeze (steady symmetrical hands resting squarely on her chest),
 * and Thigh Stroke (silky vertical bare-thigh caress gliding toward her pleated skirt hem).
 */
@Mixin(HeldItemRenderer.class)
public abstract class HeldItemRendererMixin {
    @Shadow
    private void renderArmHoldingItem(MatrixStack matrices, VertexConsumerProvider vertexConsumers,
                                      int light, float equipProgress, float swingProgress, Arm arm) {
        throw new AssertionError();
    }

    @Inject(method = "renderFirstPersonItem", at = @At("HEAD"), cancellable = true)
    private void yukicompanion$renderInteractionArms(AbstractClientPlayerEntity player, float tickDelta, float pitch,
                                                     Hand hand, float swingProgress, ItemStack item,
                                                     float equipProgress, MatrixStack matrices,
                                                     VertexConsumerProvider vertexConsumers, int light,
                                                     CallbackInfo ci) {
        YukiEntity companion = YukiEntity.findActiveInteractionFor(player);
        if (companion == null) return;

        // Draw custom arms once on MAIN_HAND and suppress distracting offhand item while interacting
        if (hand == Hand.OFF_HAND) {
            ci.cancel();
            return;
        }

        int mode = companion.getInteractMode();
        float t = (float) companion.getInteractTicks() + tickDelta;
        float ramp = MathHelper.clamp(t / (mode == YukiEntity.INTERACT_SPANK ? 7.0F : 16.0F), 0.0F, 1.0F);

        if (mode == YukiEntity.INTERACT_HUG) {
            float breathe = MathHelper.sin(t * 0.095F);
            // Right arm wrapping slowly inward around waist height
            matrices.push();
            matrices.translate(
                    MathHelper.lerp(ramp, 0.18F, -0.18F - breathe * 0.014F),
                    MathHelper.lerp(ramp, -0.32F, -0.10F + breathe * 0.010F),
                    MathHelper.lerp(ramp, 0.10F, -0.14F));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(22.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees(8.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(10.0F * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.RIGHT);
            matrices.pop();

            // Left arm wrapping slowly inward around waist height
            matrices.push();
            matrices.translate(
                    MathHelper.lerp(ramp, -0.18F, 0.18F + breathe * 0.014F),
                    MathHelper.lerp(ramp, -0.32F, -0.10F + breathe * 0.010F),
                    MathHelper.lerp(ramp, 0.10F, -0.14F));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(-22.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees(8.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(-10.0F * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.LEFT);
            matrices.pop();
        } else if (mode == YukiEntity.INTERACT_HEADPAT) {
            float pat = MathHelper.sin(t * 0.20F);
            float sweep = MathHelper.sin(t * 0.10F);
            matrices.push();
            matrices.translate(
                    -0.14F + sweep * 0.042F,
                    0.26F + pat * 0.022F,
                    -0.22F - Math.abs(pat) * 0.015F);
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(16.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees((-22.0F + pat * 5.0F) * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(20.0F * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.RIGHT);
            matrices.pop();
        } else if (mode == YukiEntity.INTERACT_SPANK) {
            float u = ((t - 1.0F) % 36.0F + 36.0F) % 36.0F / 36.0F;
            float strike = u < 0.27F
                    ? -MathHelper.sin((u / 0.27F) * (float) Math.PI * 0.5F) * 0.72F
                    : u < 0.42F
                        ? MathHelper.sin(((u - 0.27F) / 0.15F) * (float) Math.PI * 0.5F) * 1.15F
                        : MathHelper.cos(((u - 0.42F) / 0.22F) * (float) Math.PI * 0.5F) * 1.15F * Math.max(0.0F, 1.0F - (u - 0.42F) / 0.22F);
            float fwd = Math.max(0.0F, strike);
            matrices.push();
            matrices.translate(
                    -0.10F + strike * 0.055F,
                    -0.14F - strike * 0.095F,
                    -0.10F - fwd * 0.28F);
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees((-16.0F - strike * 26.0F) * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(20.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees((6.0F + strike * 18.0F) * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.RIGHT);
            matrices.pop();
        } else if (mode == YukiEntity.INTERACT_SQUEEZE) {
            // Even, straight, symmetrical, level hands resting squarely at bust height with hypnotic press-hold
            float sqWave = 0.5F + 0.5F * MathHelper.sin(t * 0.095F);
            float sqU = MathHelper.clamp((sqWave - 0.18F) / 0.64F, 0.0F, 1.0F);
            float pressHold = sqU * sqU * (3.0F - 2.0F * sqU);
            // Right hand
            matrices.push();
            matrices.translate(
                    MathHelper.lerp(ramp, 0.02F, -0.22F),
                    MathHelper.lerp(ramp, -0.26F, -0.02F),
                    MathHelper.lerp(ramp, 0.08F, -0.28F - pressHold * 0.032F));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(18.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees((-2.0F + pressHold * 3.0F) * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(0.0F));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.RIGHT);
            matrices.pop();

            // Left hand (exact mirror symmetry)
            matrices.push();
            matrices.translate(
                    MathHelper.lerp(ramp, -0.02F, 0.22F),
                    MathHelper.lerp(ramp, -0.26F, -0.02F),
                    MathHelper.lerp(ramp, 0.08F, -0.28F - pressHold * 0.032F));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(-18.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees((-2.0F + pressHold * 3.0F) * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(0.0F));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.LEFT);
            matrices.pop();
        } else if (mode == YukiEntity.INTERACT_THIGH_STROKE) {
            // First-person silky vertical bare-thigh caress gliding right beneath her pleated skirt edge (64-tick cycle)
            float u = ((t - 1.0F) % 64.0F + 64.0F) % 64.0F / 64.0F;
            float stroke = u < 0.42F
                    ? 0.5F - 0.5F * MathHelper.cos((u / 0.42F) * (float) Math.PI)
                    : u < 0.62F
                        ? 0.96F + 0.04F * MathHelper.sin(((u - 0.42F) / 0.20F) * (float) Math.PI * 2.0F)
                        : u < 0.94F
                            ? 0.5F + 0.5F * MathHelper.cos(((u - 0.62F) / 0.32F) * (float) Math.PI)
                            : 0.0F;
            float brush = MathHelper.sin((t / 20.0F) * 5.0F) * (u >= 0.40F && u < 0.64F ? 0.012F : 0.0F);
            // Right hand strokes smoothly upward along bare thigh & lingers gently under skirt edge
            matrices.push();
            matrices.translate(
                    MathHelper.lerp(ramp, 0.08F, -0.22F + brush),
                    MathHelper.lerp(ramp, -0.38F, -0.28F + stroke * 0.22F),
                    MathHelper.lerp(ramp, 0.12F, -0.22F - stroke * 0.10F));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(22.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees((12.0F - stroke * 18.0F) * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees((-6.0F + brush * 120.0F) * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.RIGHT);
            matrices.pop();

            // Left hand rests warmly steadying her outer right thigh/stocking cuff
            matrices.push();
            matrices.translate(
                    MathHelper.lerp(ramp, -0.08F, 0.26F),
                    MathHelper.lerp(ramp, -0.38F, -0.26F + stroke * 0.015F),
                    MathHelper.lerp(ramp, 0.12F, -0.20F));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(-22.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees(10.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(6.0F * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.LEFT);
            matrices.pop();
        }

        ci.cancel();
    }
}
