package com.yukicompanion;

import com.yukicompanion.entity.YukiEntity;
import com.yukicompanion.registry.ModBlocks;
import com.yukicompanion.registry.ModEntities;
import com.yukicompanion.registry.ModItems;
import com.yukicompanion.registry.ModScreenHandlers;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.object.builder.v1.entity.FabricDefaultAttributeRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class YukiCompanionMod implements ModInitializer {
    public static final String MOD_ID = "yukicompanion";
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
        LOGGER.info("Yuki Companion v1.7.1 initialized for Minecraft 1.20.1 (Yuki + Sarah + Hana + Luna + Wardrobe + Home Hammer)");
    }
}
