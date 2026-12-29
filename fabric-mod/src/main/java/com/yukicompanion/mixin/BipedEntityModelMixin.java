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
 * Loops the player's arms and torso in third-person view during Hug, Headpat, Spank, and Squeeze.
 * Keeps torso & legs planted firmly while head rotation stays free.
 */
@Mixin(BipedEntityModel.class)
public abstract class BipedEntityModelMixin<T extends LivingEntity> {
    @Shadow @Final public ModelPart body;
    @Shadow @Final public ModelPart rightArm;
    @Shadow @Final public ModelPart leftArm;
    @Shadow @Final public ModelPart rightLeg;
    @Shadow @Final public ModelPart leftLeg;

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

        // Keep torso facing strictly forward and legs planted firmly
        this.body.yaw = 0.0F;
        this.body.roll = 0.0F;
        this.rightLeg.pitch = 0.0F;
        this.rightLeg.yaw = 0.0F;
        this.rightLeg.roll = 0.0F;
        this.leftLeg.pitch = 0.0F;
        this.leftLeg.yaw = 0.0F;
        this.leftLeg.roll = 0.0F;

        float ramp = MathHelper.clamp((float) ticks / (mode == YukiEntity.INTERACT_SPANK ? 8.0F : 16.0F), 0.0F, 1.0F);
        if (mode == YukiEntity.INTERACT_HUG) {
            float squeeze = 0.5F + 0.5F * MathHelper.sin(animationProgress * 0.095F);
            this.body.pitch = MathHelper.lerp(ramp, this.body.pitch, 0.13F + squeeze * 0.025F);
            this.rightArm.pitch = MathHelper.lerp(ramp, this.rightArm.pitch, -1.32F - squeeze * 0.05F);
            this.rightArm.yaw = MathHelper.lerp(ramp, this.rightArm.yaw, -0.44F - squeeze * 0.04F);
            this.rightArm.roll = MathHelper.lerp(ramp, this.rightArm.roll, 0.08F);
            this.leftArm.pitch = MathHelper.lerp(ramp, this.leftArm.pitch, -1.32F - squeeze * 0.05F);
            this.leftArm.yaw = MathHelper.lerp(ramp, this.leftArm.yaw, 0.44F + squeeze * 0.04F);
            this.leftArm.roll = MathHelper.lerp(ramp, this.leftArm.roll, -0.08F);
        } else if (mode == YukiEntity.INTERACT_HEADPAT) {
            float pat = MathHelper.sin(animationProgress * 0.22F);
            this.body.pitch = MathHelper.lerp(ramp, this.body.pitch, 0.06F);
            this.rightArm.pitch = MathHelper.lerp(ramp, this.rightArm.pitch, -1.82F + pat * 0.09F);
            this.rightArm.yaw = MathHelper.lerp(ramp, this.rightArm.yaw, -0.18F + pat * 0.05F);
            this.rightArm.roll = MathHelper.lerp(ramp, this.rightArm.roll, -0.05F);
        } else if (mode == YukiEntity.INTERACT_SPANK) {
            float u = (float) ((ticks - 1) % 36) / 36.0F;
            float strike = u < 0.28F
                    ? -MathHelper.sin((u / 0.28F) * (float) Math.PI * 0.5F) * 0.58F
                    : MathHelper.sin(MathHelper.clamp((u - 0.28F) / 0.30F, 0.0F, 1.0F) * (float) Math.PI);
            this.body.pitch = MathHelper.lerp(ramp, this.body.pitch, 0.14F * Math.max(0.0F, strike));
            this.rightArm.pitch = MathHelper.lerp(ramp, this.rightArm.pitch, -0.68F - strike * 0.54F);
            this.rightArm.yaw = MathHelper.lerp(ramp, this.rightArm.yaw, -0.22F);
            this.rightArm.roll = MathHelper.lerp(ramp, this.rightArm.roll, 0.18F * strike);
        } else if (mode == YukiEntity.INTERACT_SQUEEZE) {
            // Even, symmetrical, level hands resting steadily right on her chest
            float press = 0.5F + 0.5F * MathHelper.sin(animationProgress * 0.12F);
            this.body.pitch = MathHelper.lerp(ramp, this.body.pitch, 0.06F);
            this.rightArm.pitch = MathHelper.lerp(ramp, this.rightArm.pitch, -1.28F - press * 0.04F);
            this.rightArm.yaw = MathHelper.lerp(ramp, this.rightArm.yaw, -0.18F);
            this.rightArm.roll = MathHelper.lerp(ramp, this.rightArm.roll, -0.02F);
            this.leftArm.pitch = MathHelper.lerp(ramp, this.leftArm.pitch, -1.28F - press * 0.04F);
            this.leftArm.yaw = MathHelper.lerp(ramp, this.leftArm.yaw, 0.18F);
            this.leftArm.roll = MathHelper.lerp(ramp, this.leftArm.roll, 0.02F);
        }
    }
}
