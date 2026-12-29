package com.yukicompanion.registry;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.entity.HanaEntity;
import com.yukicompanion.entity.LunaEntity;
import com.yukicompanion.entity.SaraEntity;
import com.yukicompanion.entity.YukiEntity;
import net.fabricmc.fabric.api.object.builder.v1.entity.FabricEntityTypeBuilder;
import net.minecraft.entity.EntityDimensions;
import net.minecraft.entity.EntityType;
import net.minecraft.entity.SpawnGroup;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.util.Identifier;

public class ModEntities {
    public static final EntityType<YukiEntity> YUKI = Registry.register(
            Registries.ENTITY_TYPE,
            new Identifier(YukiCompanionMod.MOD_ID, "yuki"),
            FabricEntityTypeBuilder.create(SpawnGroup.CREATURE, YukiEntity::new)
                    .dimensions(EntityDimensions.fixed(0.6F, 1.72F))
                    .trackRangeBlocks(64)
                    .build()
    );

    public static final EntityType<SaraEntity> SARA = Registry.register(
            Registries.ENTITY_TYPE,
            new Identifier(YukiCompanionMod.MOD_ID, "sara"),
            FabricEntityTypeBuilder.create(SpawnGroup.CREATURE, SaraEntity::new)
                    .dimensions(EntityDimensions.fixed(0.6F, 1.72F))
                    .trackRangeBlocks(64)
                    .build()
    );

    public static final EntityType<HanaEntity> HANA = Registry.register(
            Registries.ENTITY_TYPE,
            new Identifier(YukiCompanionMod.MOD_ID, "hana"),
            FabricEntityTypeBuilder.create(SpawnGroup.CREATURE, HanaEntity::new)
                    .dimensions(EntityDimensions.fixed(0.56F, 1.58F))
                    .trackRangeBlocks(64)
                    .build()
    );

    public static final EntityType<LunaEntity> LUNA = Registry.register(
            Registries.ENTITY_TYPE,
            new Identifier(YukiCompanionMod.MOD_ID, "luna"),
            FabricEntityTypeBuilder.create(SpawnGroup.CREATURE, LunaEntity::new)
                    .dimensions(EntityDimensions.fixed(0.62F, 1.80F))
                    .trackRangeBlocks(64)
                    .build()
    );

    public static void register() {
        // Trigger static initialization
    }
}
