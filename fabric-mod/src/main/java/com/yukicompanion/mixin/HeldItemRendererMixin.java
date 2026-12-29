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
 * Renders smooth animated player arms in first-person view for all 4 looping interactions:
 * Hug (slow warm embrace), Headpat (slow gentle pat), Spank (crisp 36-tick tap),
 * and Squeeze (steady symmetrical hands resting squarely on her chest).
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
            // Right arm wrapping slowly inward
            matrices.push();
            matrices.translate(
                    MathHelper.lerp(ramp, 0.20F, -0.20F - breathe * 0.016F),
                    MathHelper.lerp(ramp, -0.28F, -0.02F + breathe * 0.012F),
                    MathHelper.lerp(ramp, 0.10F, -0.15F));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(26.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees(10.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(12.0F * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.RIGHT);
            matrices.pop();

            // Left arm wrapping slowly inward
            matrices.push();
            matrices.translate(
                    MathHelper.lerp(ramp, -0.20F, 0.20F + breathe * 0.016F),
                    MathHelper.lerp(ramp, -0.28F, -0.02F + breathe * 0.012F),
                    MathHelper.lerp(ramp, 0.10F, -0.15F));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(-26.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees(10.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(-12.0F * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.LEFT);
            matrices.pop();
        } else if (mode == YukiEntity.INTERACT_HEADPAT) {
            float pat = MathHelper.sin(t * 0.22F);
            float sweep = MathHelper.sin(t * 0.11F);
            matrices.push();
            matrices.translate(
                    -0.16F + sweep * 0.045F,
                    0.22F + pat * 0.028F,
                    -0.23F - Math.abs(pat) * 0.018F);
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(18.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees((-20.0F + pat * 6.0F) * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(22.0F * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.RIGHT);
            matrices.pop();
        } else if (mode == YukiEntity.INTERACT_SPANK) {
            float u = ((t - 1.0F) % 36.0F + 36.0F) % 36.0F / 36.0F;
            float strike = u < 0.28F
                    ? -MathHelper.sin((u / 0.28F) * (float) Math.PI * 0.5F) * 0.65F
                    : MathHelper.sin(MathHelper.clamp((u - 0.28F) / 0.30F, 0.0F, 1.0F) * (float) Math.PI);
            float fwd = Math.max(0.0F, strike);
            matrices.push();
            matrices.translate(
                    -0.08F + strike * 0.06F,
                    -0.02F - strike * 0.09F,
                    -0.10F - fwd * 0.26F);
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees((-12.0F - strike * 28.0F) * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(16.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees((8.0F + strike * 22.0F) * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.RIGHT);
            matrices.pop();
        } else if (mode == YukiEntity.INTERACT_SQUEEZE) {
            // Even, symmetrical, slow gentle press squarely at chest height
            float press = 0.5F + 0.5F * MathHelper.sin(t * 0.12F);
            // Right hand
            matrices.push();
            matrices.translate(
                    MathHelper.lerp(ramp, 0.05F, -0.145F),
                    MathHelper.lerp(ramp, -0.26F, -0.05F),
                    MathHelper.lerp(ramp, 0.08F, -0.26F - press * 0.022F));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(14.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees((-4.0F + press * 3.0F) * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(4.0F * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.RIGHT);
            matrices.pop();

            // Left hand (exact mirror symmetry)
            matrices.push();
            matrices.translate(
                    MathHelper.lerp(ramp, -0.05F, 0.145F),
                    MathHelper.lerp(ramp, -0.26F, -0.05F),
                    MathHelper.lerp(ramp, 0.08F, -0.26F - press * 0.022F));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(-14.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees((-4.0F + press * 3.0F) * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(-4.0F * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.LEFT);
            matrices.pop();
        }

        ci.cancel();
    }
}
