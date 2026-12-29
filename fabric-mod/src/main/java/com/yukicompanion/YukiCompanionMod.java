package com.yukicompanion;

import com.yukicompanion.entity.YukiEntity;
import com.yukicompanion.registry.ModBlocks;
import com.yukicompanion.registry.ModEntities;
import com.yukicompanion.registry.ModItems;
import com.yukicompanion.registry.ModScreenHandlers;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.fabricmc.fabric.api.object.builder.v1.entity.FabricDefaultAttributeRegistry;
import net.minecraft.util.Identifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class YukiCompanionMod implements ModInitializer {
    public static final String MOD_ID = "yukicompanion";
    public static final Identifier STOP_INTERACTION_PACKET = new Identifier(MOD_ID, "stop_interaction");
    public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

    @Override
    public void onInitialize() {
        ModBlocks.register();
        ModEntities.register();
        ModItems.register();
        ModScreenHandlers.register();
        FabricDefaultAttributeRegistry.register(ModEntities.YUKI, YukiEntity.createYukiAttributes());
        FabricDefaultAttributeRegistry.register(ModEntities.SARA, YukiEntity.createYukiAttributes());
        FabricDefaultAttributeRegistry.register(ModEntities.HANA, YukiEntity.createYukiAttributes());
        FabricDefaultAttributeRegistry.register(ModEntities.LUNA, YukiEntity.createYukiAttributes());
        ServerPlayNetworking.registerGlobalReceiver(STOP_INTERACTION_PACKET, (server, player, handler, buf, responseSender) ->
                server.execute(() -> {
                    YukiEntity active = YukiEntity.findActiveInteractionFor(player);
                    if (active != null) {
                        active.clearInteraction();
                    }
                }));
        LOGGER.info("Yuki Companion v1.7.2 initialized for Minecraft 1.20.1 (Yuki + Sarah + Hana + Luna + 1st/3rd-Person Looping Interactions)");
    }
}
