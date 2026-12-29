package com.yukicompanion.registry;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.screen.WardrobeScreenHandler;
import com.yukicompanion.screen.YukiMenuScreenHandler;
import net.fabricmc.fabric.api.screenhandler.v1.ExtendedScreenHandlerType;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.screen.ScreenHandlerType;
import net.minecraft.util.Identifier;

public class ModScreenHandlers {
    public static final ScreenHandlerType<YukiMenuScreenHandler> YUKI_MENU = Registry.register(
            Registries.SCREEN_HANDLER,
            new Identifier(YukiCompanionMod.MOD_ID, "yuki_menu"),
            new ExtendedScreenHandlerType<>(YukiMenuScreenHandler::new)
    );

    public static final ScreenHandlerType<WardrobeScreenHandler> WARDROBE_MENU = Registry.register(
            Registries.SCREEN_HANDLER,
            new Identifier(YukiCompanionMod.MOD_ID, "wardrobe_menu"),
            new ExtendedScreenHandlerType<>(WardrobeScreenHandler::new)
    );

    public static void register() {
        // Trigger static initialization
    }
}
