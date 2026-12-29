package com.yukicompanion.client;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.client.render.HanaEntityRenderer;
import com.yukicompanion.client.render.LunaEntityRenderer;
import com.yukicompanion.client.render.SaraEntityRenderer;
import com.yukicompanion.client.render.YukiEntityRenderer;
import com.yukicompanion.client.screen.WardrobeScreen;
import com.yukicompanion.client.screen.YukiMenuScreen;
import com.yukicompanion.registry.ModEntities;
import com.yukicompanion.registry.ModScreenHandlers;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.rendering.v1.EntityRendererRegistry;
import net.fabricmc.fabric.api.resource.ResourceManagerHelper;
import net.fabricmc.fabric.api.resource.SimpleSynchronousResourceReloadListener;
import net.minecraft.client.gui.screen.ingame.HandledScreens;
import net.minecraft.resource.ResourceManager;
import net.minecraft.resource.ResourceType;
import net.minecraft.util.Identifier;

public class YukiCompanionClient implements ClientModInitializer {
    @Override
    public void onInitializeClient() {
        EntityRendererRegistry.register(ModEntities.YUKI, YukiEntityRenderer::new);
        EntityRendererRegistry.register(ModEntities.SARA, SaraEntityRenderer::new);
        EntityRendererRegistry.register(ModEntities.HANA, HanaEntityRenderer::new);
        EntityRendererRegistry.register(ModEntities.LUNA, LunaEntityRenderer::new);
        HandledScreens.register(ModScreenHandlers.YUKI_MENU, YukiMenuScreen::new);
        HandledScreens.register(ModScreenHandlers.WARDROBE_MENU, WardrobeScreen::new);

        ResourceManagerHelper.get(ResourceType.CLIENT_RESOURCES).registerReloadListener(
                new SimpleSynchronousResourceReloadListener() {
                    private final Identifier id = new Identifier(YukiCompanionMod.MOD_ID, "rig_reloader");

                    @Override
                    public Identifier getFabricId() {
                        return id;
                    }

                    @Override
                    public void reload(ResourceManager manager) {
                        YukiRigData.invalidate();
                    }
                }
        );
    }
}
