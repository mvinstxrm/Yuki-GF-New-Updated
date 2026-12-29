package com.yukicompanion.mixin;

import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.input.Input;
import net.minecraft.client.input.KeyboardInput;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Freezes player WASD/jump/sneak movement during an active hug while keeping head turning 100% free.
 */
@Mixin(KeyboardInput.class)
public abstract class KeyboardInputMixin {
    @Inject(method = "tick", at = @At("TAIL"))
    private void yukicompanion$freezeDuringHug(boolean slowDown, float slowDownFactor, CallbackInfo ci) {
        MinecraftClient client = MinecraftClient.getInstance();
        if (client.player == null) return;
        YukiEntity active = YukiEntity.findActiveInteractionFor(client.player);
        if (active != null && active.getInteractMode() == YukiEntity.INTERACT_HUG) {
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
}
