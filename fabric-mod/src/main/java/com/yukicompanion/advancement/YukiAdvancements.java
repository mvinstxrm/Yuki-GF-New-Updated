package com.yukicompanion.advancement;

import com.yukicompanion.YukiCompanionMod;
import net.minecraft.advancement.Advancement;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.util.Identifier;

/**
 * Grants Yuki's custom advancement branch entries (replacing vanilla "Друг человека").
 * Uses Fabric/Yarn 1.20.1 AdvancementLoader + "minecraft:impossible" criteria.
 */
public final class YukiAdvancements {
    private YukiAdvancements() {}

    public static void grant(ServerPlayerEntity player, String id) {
        MinecraftServer server = player.getServer();
        if (server == null) return;
        Advancement adv = server.getAdvancementLoader().get(new Identifier(YukiCompanionMod.MOD_ID, id));
        if (adv != null && !player.getAdvancementTracker().getProgress(adv).isDone()) {
            player.getAdvancementTracker().grantCriterion(adv, "done");
        }
    }
}
