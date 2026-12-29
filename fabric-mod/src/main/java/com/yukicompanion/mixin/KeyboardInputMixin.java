package com.yukicompanion.mixin;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.entity.YukiEntity;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.fabricmc.fabric.api.networking.v1.PacketByteBufs;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.input.Input;
import net.minecraft.client.input.KeyboardInput;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Freezes player movement AND locks body rotation facing the companion during all 4 interactions
 * (keeping head turning & third-person camera orbit 100% free), and stops on Shift.
 */
@Mixin(KeyboardInput.class)
public abstract class KeyboardInputMixin {
    private boolean yukicompanion$stopSent = false;

    @Inject(method = "tick", at = @At("TAIL"))
    private void yukicompanion$handleInteractionInput(boolean slowDown, float slowDownFactor, CallbackInfo ci) {
        MinecraftClient client = MinecraftClient.getInstance();
        if (client.player == null) return;
        YukiEntity active = YukiEntity.findActiveInteractionFor(client.player);
        if (active == null) {
            yukicompanion$stopSent = false;
            return;
        }
        if (client.options.sneakKey.isPressed()) {
            if (!yukicompanion$stopSent) {
                yukicompanion$stopSent = true;
                ClientPlayNetworking.send(YukiCompanionMod.STOP_INTERACTION_PACKET, PacketByteBufs.empty());
            }
        } else {
            yukicompanion$stopSent = false;
        }
        float lockYaw = YukiEntity.computeInteractionBodyYaw(client.player, active);
        client.player.bodyYaw = lockYaw;
        client.player.prevBodyYaw = lockYaw;

        Input self = (Input) (Object) this;
        self.movementForward = 0.0F;
        self.movementSideways = 0.0F;
        self.pressingForward = false;
        self.pressingBack = false;
        self.pressingLeft = false;
        self.pressingRight = false;
        self.jumping = false;
        self.sneaking = false;
    }
}
