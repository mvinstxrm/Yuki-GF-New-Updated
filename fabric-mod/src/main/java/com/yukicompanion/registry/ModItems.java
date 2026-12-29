package com.yukicompanion.registry;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.item.HomeHammerItem;
import net.fabricmc.fabric.api.item.v1.FabricItemSettings;
import net.fabricmc.fabric.api.itemgroup.v1.ItemGroupEvents;
import net.minecraft.item.BlockItem;
import net.minecraft.item.Item;
import net.minecraft.item.ItemGroups;
import net.minecraft.item.SpawnEggItem;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.util.Identifier;

public class ModItems {
    public static final Item YUKI_SPAWN_EGG = Registry.register(
            Registries.ITEM,
            new Identifier(YukiCompanionMod.MOD_ID, "yuki_spawn_egg"),
            // 0xFFFFFF keeps our custom 16x16 pixel-art egg texture completely untinted
            new SpawnEggItem(ModEntities.YUKI, 0xFFFFFF, 0xFFFFFF, new FabricItemSettings())
    );

    public static final Item SARA_SPAWN_EGG = Registry.register(
            Registries.ITEM,
            new Identifier(YukiCompanionMod.MOD_ID, "sara_spawn_egg"),
            new SpawnEggItem(ModEntities.SARA, 0xFFFFFF, 0xFFFFFF, new FabricItemSettings())
    );

    public static final Item HANA_SPAWN_EGG = Registry.register(
            Registries.ITEM,
            new Identifier(YukiCompanionMod.MOD_ID, "hana_spawn_egg"),
            new SpawnEggItem(ModEntities.HANA, 0xFFFFFF, 0xFFFFFF, new FabricItemSettings())
    );

    public static final Item LUNA_SPAWN_EGG = Registry.register(
            Registries.ITEM,
            new Identifier(YukiCompanionMod.MOD_ID, "luna_spawn_egg"),
            new SpawnEggItem(ModEntities.LUNA, 0xFFFFFF, 0xFFFFFF, new FabricItemSettings())
    );

    public static final Item WARDROBE = Registry.register(
            Registries.ITEM,
            new Identifier(YukiCompanionMod.MOD_ID, "wardrobe"),
            new BlockItem(ModBlocks.WARDROBE, new FabricItemSettings())
    );

    public static final Item HOME_HAMMER = Registry.register(
            Registries.ITEM,
            new Identifier(YukiCompanionMod.MOD_ID, "home_hammer"),
            new HomeHammerItem(new FabricItemSettings().maxCount(1))
    );

    public static void register() {
        ItemGroupEvents.modifyEntriesEvent(ItemGroups.SPAWN_EGGS)
                .register(entries -> {
                    entries.add(YUKI_SPAWN_EGG);
                    entries.add(SARA_SPAWN_EGG);
                    entries.add(HANA_SPAWN_EGG);
                    entries.add(LUNA_SPAWN_EGG);
                });
        ItemGroupEvents.modifyEntriesEvent(ItemGroups.FUNCTIONAL)
                .register(entries -> entries.add(WARDROBE));
        ItemGroupEvents.modifyEntriesEvent(ItemGroups.TOOLS)
                .register(entries -> entries.add(HOME_HAMMER));
    }
}
