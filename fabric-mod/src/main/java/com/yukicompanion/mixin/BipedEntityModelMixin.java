package com.yukicompanion.mixin;

import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.model.ModelPart;
import net.minecraft.client.render.entity.model.BipedEntityModel;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.util.math.MathHelper;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Poses the player's arms and torso in third-person view during Hug, Headpat, and Spank interactions.
 * Runs right before PlayerEntityModel copies arm transforms to outer sleeve layers.
 */
@Mixin(BipedEntityModel.class)
public abstract class BipedEntityModelMixin<T extends LivingEntity> {
    @Shadow @Final public ModelPart body;
    @Shadow @Final public ModelPart rightArm;
    @Shadow @Final public ModelPart leftArm;

    @Inject(method = "setAngles(Lnet/minecraft/entity/LivingEntity;FFFFF)V", at = @At("TAIL"))
    private void yukicompanion$posePlayerInteraction(T livingEntity, float limbAngle, float limbDistance,
                                                     float animationProgress, float headYaw, float headPitch,
                                                     CallbackInfo ci) {
        if (!(livingEntity instanceof PlayerEntity player)) return;
        YukiEntity companion = YukiEntity.findActiveInteractionFor(player);
        if (companion == null) return;

        int mode = companion.getInteractMode();
        int ticks = companion.getInteractTicks();
        if (ticks <= 0) return;

        if (mode == YukiEntity.INTERACT_HUG) {
            float u = 1.0F - (float) ticks / 55.0F;
            float fade = MathHelper.clamp(u / 0.18F, 0.0F, 1.0F) * MathHelper.clamp((1.0F - u) / 0.22F, 0.0F, 1.0F);
            this.body.pitch = MathHelper.lerp(fade, this.body.pitch, 0.14F);
            this.rightArm.pitch = MathHelper.lerp(fade, this.rightArm.pitch, -1.32F);
            this.rightArm.yaw = MathHelper.lerp(fade, this.rightArm.yaw, -0.44F);
            this.rightArm.roll = MathHelper.lerp(fade, this.rightArm.roll, 0.08F);
            this.leftArm.pitch = MathHelper.lerp(fade, this.leftArm.pitch, -1.32F);
            this.leftArm.yaw = MathHelper.lerp(fade, this.leftArm.yaw, 0.44F);
            this.leftArm.roll = MathHelper.lerp(fade, this.leftArm.roll, -0.08F);
        } else if (mode == YukiEntity.INTERACT_HEADPAT) {
            float u = 1.0F - (float) ticks / 60.0F;
            float fade = MathHelper.clamp(u / 0.14F, 0.0F, 1.0F) * MathHelper.clamp((1.0F - u) / 0.20F, 0.0F, 1.0F);
            float pat = MathHelper.sin(animationProgress * 0.65F);
            this.body.pitch = MathHelper.lerp(fade, this.body.pitch, 0.08F);
            this.rightArm.pitch = MathHelper.lerp(fade, this.rightArm.pitch, -1.85F + pat * 0.14F);
            this.rightArm.yaw = MathHelper.lerp(fade, this.rightArm.yaw, -0.18F + pat * 0.08F);
            this.rightArm.roll = MathHelper.lerp(fade, this.rightArm.roll, -0.06F);
        } else if (mode == YukiEntity.INTERACT_SPANK) {
            float u = 1.0F - (float) ticks / 42.0F;
            float env = MathHelper.clamp(u / 0.14F, 0.0F, 1.0F) * MathHelper.clamp((1.0F - u) / 0.24F, 0.0F, 1.0F);
            // Crisp windup (0..0.24) -> forward tap (0.26..0.46) -> settle back
            float strike = u < 0.24F
                    ? -MathHelper.sin((u / 0.24F) * (float) Math.PI * 0.5F) * 0.55F
                    : MathHelper.sin(MathHelper.clamp((u - 0.24F) / 0.28F, 0.0F, 1.0F) * (float) Math.PI);
            this.body.pitch = MathHelper.lerp(env, this.body.pitch, 0.14F * Math.max(0.0F, strike));
            this.rightArm.pitch = MathHelper.lerp(env, this.rightArm.pitch, -0.68F - strike * 0.52F);
            this.rightArm.yaw = MathHelper.lerp(env, this.rightArm.yaw, -0.22F);
            this.rightArm.roll = MathHelper.lerp(env, this.rightArm.roll, 0.16F * strike);
        }
    }
}
