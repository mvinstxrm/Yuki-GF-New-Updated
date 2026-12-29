package com.yukicompanion.mixin;

import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.entity.LivingEntityRenderer;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.PlayerEntity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Pins player.bodyYaw & prevBodyYaw facing the companion every render frame so the torso and legs
 * stay completely locked in third-person view while head turning and camera orbit remain free.
 */
@Mixin(LivingEntityRenderer.class)
public abstract class LivingEntityRendererMixin<T extends LivingEntity> {
    @Inject(
        method = "render(Lnet/minecraft/entity/LivingEntity;FFLnet/minecraft/client/util/math/MatrixStack;Lnet/minecraft/client/render/VertexConsumerProvider;I)V",
        at = @At("HEAD")
    )
    private void yukicompanion$lockPlayerBodyYaw(T entity, float yaw, float tickDelta,
                                                 MatrixStack matrices, VertexConsumerProvider vertexConsumers,
                                                 int light, CallbackInfo ci) {
        if (!(entity instanceof PlayerEntity player)) return;
        YukiEntity companion = YukiEntity.findActiveInteractionFor(player);
        if (companion == null) return;
        float lockYaw = YukiEntity.computeInteractionBodyYaw(player, companion);
        player.bodyYaw = lockYaw;
        player.prevBodyYaw = lockYaw;
    }
}
