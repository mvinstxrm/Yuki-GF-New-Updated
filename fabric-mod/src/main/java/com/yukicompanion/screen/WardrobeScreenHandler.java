package com.yukicompanion.screen;

import com.yukicompanion.entity.YukiEntity;
import com.yukicompanion.registry.ModScreenHandlers;
import net.minecraft.entity.Entity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.item.ItemStack;
import net.minecraft.network.PacketByteBuf;
import net.minecraft.screen.ScreenHandler;
import org.jetbrains.annotations.Nullable;

/**
 * Syncs outfit changes from WardrobeScreen to nearby Yuki, Sarah, Hana & Luna entities.
 * Button ID ranges:
 *   0..3   -> switch active character (0=Yuki, 1=Sarah, 2=Hana, 3=Luna)
 *   10..17 -> switch category tab (presets, top, bra, skirt, briefs, stockings, shoes, accessory)
 *   100..105 -> apply full preset
 *   200 + slot*16 + optionIdx -> select individual wardrobe item
 */
public class WardrobeScreenHandler extends ScreenHandler {
    public static final int BTN_CHAR_YUKI = 0;
    public static final int BTN_CHAR_SARA = 1;
    public static final int BTN_CHAR_HANA = 2;
    public static final int BTN_CHAR_LUNA = 3;
    public static final int BTN_TAB_BASE = 10;
    public static final int BTN_PRESET_BASE = 100;
    public static final int BTN_OPT_BASE = 200;

    public static final int TAB_PRESETS = 0;
    public static final int TAB_TOP = 1;
    public static final int TAB_BRA = 2;
    public static final int TAB_SKIRT = 3;
    public static final int TAB_BRIEFS = 4;
    public static final int TAB_STOCKINGS = 5;
    public static final int TAB_SHOES = 6;
    public static final int TAB_ACCESSORY = 7;

    private final YukiEntity[] companions = new YukiEntity[4];
    private int activeChar; // 0=Yuki, 1=Sarah, 2=Hana, 3=Luna
    private int activeTab = TAB_PRESETS;

    public WardrobeScreenHandler(int syncId, PlayerInventory playerInv, PacketByteBuf buf) {
        this(syncId, playerInv,
                resolve(playerInv.player, buf.readInt()),
                resolve(playerInv.player, buf.readInt()),
                resolve(playerInv.player, buf.readInt()),
                resolve(playerInv.player, buf.readInt()));
    }

    @Nullable
    private static YukiEntity resolve(PlayerEntity player, int id) {
        if (id < 0) return null;
        Entity e = player.getWorld().getEntityById(id);
        return e instanceof YukiEntity ye ? ye : null;
    }

    public WardrobeScreenHandler(int syncId, PlayerInventory playerInv,
                                 @Nullable YukiEntity yuki, @Nullable YukiEntity sara,
                                 @Nullable YukiEntity hana, @Nullable YukiEntity luna) {
        super(ModScreenHandlers.WARDROBE_MENU, syncId);
        this.companions[0] = yuki;
        this.companions[1] = sara;
        this.companions[2] = hana;
        this.companions[3] = luna;
        this.activeChar = 0;
        for (int i = 0; i < 4; i++) {
            if (this.companions[i] != null) {
                this.activeChar = i;
                break;
            }
        }
    }

    @Nullable
    public YukiEntity getCompanion(int variant) {
        return variant >= 0 && variant < 4 ? companions[variant] : null;
    }

    @Nullable
    public YukiEntity getYuki() {
        return companions[0];
    }

    @Nullable
    public YukiEntity getSara() {
        return companions[1];
    }

    @Nullable
    public YukiEntity getActiveCompanion() {
        return companions[activeChar];
    }

    public int getActiveChar() {
        return activeChar;
    }

    public int getActiveTab() {
        return activeTab;
    }

    public void setActiveCharClient(int c) {
        if (c >= 0 && c < 4 && companions[c] != null) this.activeChar = c;
    }

    public void setActiveTabClient(int tab) {
        this.activeTab = Math.max(0, Math.min(7, tab));
    }

    @Override
    public boolean onButtonClick(PlayerEntity player, int id) {
        if (id >= BTN_CHAR_YUKI && id <= BTN_CHAR_LUNA && companions[id] != null) {
            activeChar = id;
            return true;
        }
        if (id >= BTN_TAB_BASE && id <= BTN_TAB_BASE + 7) {
            activeTab = id - BTN_TAB_BASE;
            return true;
        }

        YukiEntity target = getActiveCompanion();
        if (target == null) return false;

        if (id >= BTN_PRESET_BASE && id < BTN_PRESET_BASE + 12) {
            target.applyWardrobePreset(id - BTN_PRESET_BASE);
            return true;
        }

        if (id >= BTN_OPT_BASE && id < BTN_OPT_BASE + 7 * 32) {
            int rel = id - BTN_OPT_BASE;
            int slot = rel / 32;
            int optIdx = rel % 32;
            target.setWardrobeSlot(slot, optIdx);
            return true;
        }

        return false;
    }

    @Override
    public ItemStack quickMove(PlayerEntity player, int slot) {
        return ItemStack.EMPTY;
    }

    @Override
    public boolean canUse(PlayerEntity player) {
        return true;
    }
}
