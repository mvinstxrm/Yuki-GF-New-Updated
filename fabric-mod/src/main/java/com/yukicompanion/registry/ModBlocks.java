package com.yukicompanion.registry;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.block.WardrobeBlock;
import net.fabricmc.fabric.api.object.builder.v1.block.FabricBlockSettings;
import net.minecraft.block.Block;
import net.minecraft.block.MapColor;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.sound.BlockSoundGroup;
import net.minecraft.util.Identifier;

public class ModBlocks {
    public static final Block WARDROBE = Registry.register(
            Registries.BLOCK,
            new Identifier(YukiCompanionMod.MOD_ID, "wardrobe"),
            new WardrobeBlock(FabricBlockSettings.create()
                    .mapColor(MapColor.OFF_WHITE)
                    .strength(2.2F)
                    .sounds(BlockSoundGroup.WOOD)
                    .nonOpaque())
    );

    public static void register() {
        // Trigger static initialization
    }
}
