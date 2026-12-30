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
    @Shadow @Final public ModelPart head;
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
            // Player arms wrap cleanly BELOW Yuki's arms around her waist/lower back
            float hugWave = 0.5F + 0.5F * MathHelper.sin(animationProgress * 0.095F);
            float sqHold = (float) Math.pow(hugWave, 1.35D);
            this.body.pitch = MathHelper.lerp(ramp, this.body.pitch, 0.14F + sqHold * 0.03F);
            this.rightArm.pitch = MathHelper.lerp(ramp, this.rightArm.pitch, -1.16F - sqHold * 0.055F);
            this.rightArm.yaw = MathHelper.lerp(ramp, this.rightArm.yaw, -0.24F - sqHold * 0.04F);
            this.rightArm.roll = MathHelper.lerp(ramp, this.rightArm.roll, 0.04F);
            this.leftArm.pitch = MathHelper.lerp(ramp, this.leftArm.pitch, -1.16F - sqHold * 0.055F);
            this.leftArm.yaw = MathHelper.lerp(ramp, this.leftArm.yaw, 0.24F + sqHold * 0.04F);
            this.leftArm.roll = MathHelper.lerp(ramp, this.leftArm.roll, -0.04F);
        } else if (mode == YukiEntity.INTERACT_HEADPAT) {
            // Raised cleanly ON TOP of her crown (y ≈ 1.65..1.70), gentle slow sweeping pat
            float pat = MathHelper.sin(animationProgress * 0.20F);
            float sweep = MathHelper.sin(animationProgress * 0.10F);
            this.body.pitch = MathHelper.lerp(ramp, this.body.pitch, 0.08F);
            this.rightArm.pitch = MathHelper.lerp(ramp, this.rightArm.pitch, -2.50F + pat * 0.075F);
            this.rightArm.yaw = MathHelper.lerp(ramp, this.rightArm.yaw, -0.22F);
            this.rightArm.roll = MathHelper.lerp(ramp, this.rightArm.roll, 0.28F + sweep * 0.09F);
        } else if (mode == YukiEntity.INTERACT_SPANK) {
            // Crisp 36-tick anticipation + snap + recoil aimed squarely at her pleated skirt / rear
            float u = (float) ((ticks - 1) % 36) / 36.0F;
            float strike = u < 0.27F
                    ? -MathHelper.sin((u / 0.27F) * (float) Math.PI * 0.5F) * 0.72F
                    : u < 0.42F
                        ? MathHelper.sin(((u - 0.27F) / 0.15F) * (float) Math.PI * 0.5F) * 1.15F
                        : MathHelper.cos(((u - 0.42F) / 0.22F) * (float) Math.PI * 0.5F) * 1.15F * Math.max(0.0F, 1.0F - (u - 0.42F) / 0.22F);
            float fwd = Math.max(0.0F, strike);
            this.body.pitch = MathHelper.lerp(ramp, this.body.pitch, 0.14F * Math.max(0.18F, fwd));
            this.rightArm.pitch = MathHelper.lerp(ramp, this.rightArm.pitch, -0.58F - strike * 0.24F);
            this.rightArm.yaw = MathHelper.lerp(ramp, this.rightArm.yaw, -0.40F - fwd * 0.04F);
            this.rightArm.roll = MathHelper.lerp(ramp, this.rightArm.roll, 0.04F);
        } else if (mode == YukiEntity.INTERACT_SQUEEZE) {
            // Straight, level, symmetrical hands resting cleanly on bust with dual-phase hypnotic press
            float sqWave = 0.5F + 0.5F * MathHelper.sin(animationProgress * 0.095F);
            float sqU = MathHelper.clamp((sqWave - 0.18F) / 0.64F, 0.0F, 1.0F);
            float pressHold = sqU * sqU * (3.0F - 2.0F * sqU);
            this.body.pitch = MathHelper.lerp(ramp, this.body.pitch, 0.04F + pressHold * 0.014F);
            this.rightArm.pitch = MathHelper.lerp(ramp, this.rightArm.pitch, -1.44F - pressHold * 0.042F);
            this.rightArm.yaw = MathHelper.lerp(ramp, this.rightArm.yaw, -0.38F);
            this.rightArm.roll = MathHelper.lerp(ramp, this.rightArm.roll, 0.0F);
            this.leftArm.pitch = MathHelper.lerp(ramp, this.leftArm.pitch, -1.44F - pressHold * 0.042F);
            this.leftArm.yaw = MathHelper.lerp(ramp, this.leftArm.yaw, 0.38F);
            this.leftArm.roll = MathHelper.lerp(ramp, this.leftArm.roll, 0.0F);
        } else if (mode == YukiEntity.INTERACT_THIGH_STROKE) {
            // Smooth romantic one-knee kneel with silky vertical bare-thigh caress (64-tick cycle)
            float u = ((float) ((companion.getInteractTicks() - 1) % 64)) / 64.0F;
            float stroke = u < 0.42F
                    ? 0.5F - 0.5F * MathHelper.cos((u / 0.42F) * (float) Math.PI)
                    : u < 0.62F
                        ? 0.96F + 0.04F * MathHelper.sin(((u - 0.42F) / 0.20F) * (float) Math.PI * 2.0F)
                        : u < 0.94F
                            ? 0.5F + 0.5F * MathHelper.cos(((u - 0.62F) / 0.32F) * (float) Math.PI)
                            : 0.0F;
            float dropPx = 4.6F * ramp;
            this.head.pivotY += dropPx;
            this.body.pivotY += dropPx;
            this.rightArm.pivotY += dropPx;
            this.leftArm.pivotY += dropPx;
            this.rightLeg.pitch = MathHelper.lerp(ramp, this.rightLeg.pitch, -0.88F);
            this.leftLeg.pitch = MathHelper.lerp(ramp, this.leftLeg.pitch, 1.02F);
            this.body.pitch = MathHelper.lerp(ramp, this.body.pitch, 0.22F + stroke * 0.025F);
            this.head.pitch = MathHelper.lerp(ramp, this.head.pitch, -0.34F - stroke * 0.025F);
            this.rightArm.pitch = MathHelper.lerp(ramp, this.rightArm.pitch, -0.96F - stroke * 0.28F);
            this.rightArm.yaw = MathHelper.lerp(ramp, this.rightArm.yaw, -0.21F + stroke * 0.04F);
            this.rightArm.roll = MathHelper.lerp(ramp, this.rightArm.roll, 0.04F);
            this.leftArm.pitch = MathHelper.lerp(ramp, this.leftArm.pitch, -1.04F - stroke * 0.02F);
            this.leftArm.yaw = MathHelper.lerp(ramp, this.leftArm.yaw, 0.24F);
            this.leftArm.roll = MathHelper.lerp(ramp, this.leftArm.roll, -0.04F);
        }
    }
}
