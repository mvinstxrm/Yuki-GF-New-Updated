package com.yukicompanion.screen;

import com.yukicompanion.entity.YukiEntity;
import com.yukicompanion.registry.ModScreenHandlers;
import net.minecraft.entity.Entity;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.mob.MobEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.inventory.Inventory;
import net.minecraft.inventory.SimpleInventory;
import net.minecraft.item.ArmorItem;
import net.minecraft.item.ItemStack;
import net.minecraft.network.PacketByteBuf;
import net.minecraft.screen.ScreenHandler;
import net.minecraft.screen.slot.Slot;
import net.minecraft.server.network.ServerPlayerEntity;
import org.jetbrains.annotations.Nullable;

public class YukiMenuScreenHandler extends ScreenHandler {
    public static final int TAB_INVENTORY = 0;
    public static final int TAB_ACTIONS = 1;
    public static final int TAB_GATHER = 2;
    public static final int TAB_TALK = 3;

    // Layout constants matching YukiMenuScreen (248 x 214)
    public static final int ARMOR_SLOT_X = 86;
    public static final int ARMOR_SLOT_Y = 36;
    public static final int YUKI_INV_X = 122;
    public static final int YUKI_INV_Y = 44;
    public static final int PLAYER_INV_X = 44;
    public static final int PLAYER_INV_Y = 128;
    public static final int PLAYER_HOTBAR_Y = 186;

    // Button IDs routed via vanilla ButtonClickC2SPacket
    public static final int BTN_ACTION_STAY = 0;
    public static final int BTN_ACTION_SIT = 1;
    public static final int BTN_ACTION_FOLLOW = 2;
    public static final int BTN_ACTION_HUG = 3;
    public static final int BTN_TOGGLE_STOCKINGS = 4;
    public static final int BTN_ACTION_SLEEP = 5;
    public static final int BTN_ACTION_HEADPAT = 6;
    public static final int BTN_ACTION_SPANK = 7;
    public static final int BTN_ACTION_SQUEEZE = 8;
    public static final int BTN_ACTION_THIGH_STROKE = 9;

    public static final int BTN_GATHER_FOOD = 10;
    public static final int BTN_GATHER_WOOD = 11;
    public static final int BTN_GATHER_STONE = 12;
    public static final int BTN_GATHER_ORE = 13;

    public static final int BTN_QTY_MINUS = 20;
    public static final int BTN_QTY_PLUS = 21;
    public static final int BTN_QTY_INF = 22;
    public static final int BTN_QTY_8 = 23;
    public static final int BTN_QTY_16 = 24;
    public static final int BTN_QTY_32 = 25;
    public static final int BTN_QTY_64 = 26;
    public static final int BTN_GATHER_TOGGLE = 27;

    public static final int BTN_TALK_BASE = 30; // 30..35
    public static final int BTN_TAB_BASE = 40;  // 40..43

    private static final EquipmentSlot[] ARMOR_SLOTS = {
            EquipmentSlot.HEAD,
            EquipmentSlot.CHEST,
            EquipmentSlot.LEGS,
            EquipmentSlot.FEET
    };

    @Nullable
    private final YukiEntity yuki;
    private final Inventory yukiInventory;
    private final Inventory armorInventory;
    private int activeTab = TAB_INVENTORY;

    // Client constructor (ExtendedScreenHandlerType)
    public YukiMenuScreenHandler(int syncId, PlayerInventory playerInv, PacketByteBuf buf) {
        this(syncId, playerInv, resolveYuki(playerInv.player, buf.readInt()));
    }

    @Nullable
    private static YukiEntity resolveYuki(PlayerEntity player, int entityId) {
        Entity e = player.getWorld().getEntityById(entityId);
        return e instanceof YukiEntity ? (YukiEntity) e : null;
    }

    // Server constructor
    public YukiMenuScreenHandler(int syncId, PlayerInventory playerInv, @Nullable YukiEntity yuki) {
        super(ModScreenHandlers.YUKI_MENU, syncId);
        this.yuki = yuki;
        this.yukiInventory = yuki != null ? yuki.getYukiInventory() : new SimpleInventory(YukiEntity.INVENTORY_SIZE);
        this.armorInventory = new EquipmentBackingInventory(yuki);

        // 0..3: Yuki's 4 armor slots (HEAD, CHEST, LEGS, FEET)
        for (int i = 0; i < 4; i++) {
            final EquipmentSlot eqSlot = ARMOR_SLOTS[i];
            this.addSlot(new ToggleableSlot(this.armorInventory, i, ARMOR_SLOT_X, ARMOR_SLOT_Y + i * 18) {
                @Override
                public boolean canInsert(ItemStack stack) {
                    return stack.getItem() instanceof ArmorItem
                            && MobEntity.getPreferredEquipmentSlot(stack) == eqSlot;
                }

                @Override
                public int getMaxItemCount() {
                    return 1;
                }
            });
        }

        // 4..21: Yuki's 18-slot inventory (6 columns x 3 rows)
        for (int row = 0; row < 3; row++) {
            for (int col = 0; col < 6; col++) {
                this.addSlot(new ToggleableSlot(
                        this.yukiInventory,
                        col + row * 6,
                        YUKI_INV_X + col * 18,
                        YUKI_INV_Y + row * 18
                ));
            }
        }

        // 22..48: Player inventory (9 x 3)
        for (int row = 0; row < 3; row++) {
            for (int col = 0; col < 9; col++) {
                this.addSlot(new ToggleableSlot(
                        playerInv,
                        col + row * 9 + 9,
                        PLAYER_INV_X + col * 18,
                        PLAYER_INV_Y + row * 18
                ));
            }
        }

        // 49..57: Player hotbar (9 x 1)
        for (int col = 0; col < 9; col++) {
            this.addSlot(new ToggleableSlot(
                    playerInv,
                    col,
                    PLAYER_INV_X + col * 18,
                    PLAYER_HOTBAR_Y
            ));
        }
    }

    @Nullable
    public YukiEntity getYuki() {
        return this.yuki;
    }

    public int getActiveTab() {
        return this.activeTab;
    }

    public void setActiveTabClient(int tab) {
        this.activeTab = Math.max(0, Math.min(3, tab));
    }

    @Override
    public boolean canUse(PlayerEntity player) {
        return this.yuki != null && this.yuki.isAlive() && this.yuki.squaredDistanceTo(player) <= 100.0D;
    }

    @Override
    public boolean onButtonClick(PlayerEntity player, int id) {
        if (this.yuki == null) return false;

        if (id >= BTN_TAB_BASE && id <= BTN_TAB_BASE + 3) {
            this.activeTab = id - BTN_TAB_BASE;
            return true;
        }

        // Ensure Yuki belongs to the interacting player once they command/talk to her
        if (!this.yuki.isTamed() && (id == BTN_ACTION_FOLLOW || id == BTN_ACTION_STAY || id == BTN_ACTION_SIT
                || id == BTN_ACTION_HUG || id == BTN_ACTION_HEADPAT || id == BTN_ACTION_SPANK || id == BTN_ACTION_SQUEEZE
                || id == BTN_ACTION_THIGH_STROKE
                || id == BTN_GATHER_TOGGLE || (id >= BTN_TALK_BASE && id < BTN_TALK_BASE + 6))) {
            this.yuki.setOwner(player);
        }

        boolean idleNoTask = !this.yuki.isGathering() && !this.yuki.isSleepingInBed();
        switch (id) {
            case BTN_ACTION_STAY:
                if (this.yuki.getActionMode() == YukiEntity.ACTION_STAY && idleNoTask) {
                    this.yuki.cancelAllActionsAndRoam(player);
                } else {
                    this.yuki.setActionMode(YukiEntity.ACTION_STAY);
                }
                return true;
            case BTN_ACTION_SIT:
                if (this.yuki.getActionMode() == YukiEntity.ACTION_SIT && idleNoTask) {
                    this.yuki.cancelAllActionsAndRoam(player);
                } else {
                    this.yuki.setActionMode(YukiEntity.ACTION_SIT);
                }
                return true;
            case BTN_ACTION_FOLLOW:
                if (this.yuki.getActionMode() == YukiEntity.ACTION_FOLLOW && idleNoTask) {
                    this.yuki.cancelAllActionsAndRoam(player);
                } else {
                    this.yuki.setActionMode(YukiEntity.ACTION_FOLLOW);
                }
                return true;
            case BTN_ACTION_HUG:
                this.yuki.requestHug(player);
                if (player instanceof ServerPlayerEntity sp) sp.closeHandledScreen();
                return true;
            case BTN_ACTION_HEADPAT:
                this.yuki.requestHeadpat(player);
                if (player instanceof ServerPlayerEntity sp) sp.closeHandledScreen();
                return true;
            case BTN_ACTION_SPANK:
                this.yuki.requestSpank(player);
                if (player instanceof ServerPlayerEntity sp) sp.closeHandledScreen();
                return true;
            case BTN_ACTION_SQUEEZE:
                this.yuki.requestSqueeze(player);
                if (player instanceof ServerPlayerEntity sp) sp.closeHandledScreen();
                return true;
            case BTN_ACTION_THIGH_STROKE:
                this.yuki.requestThighStroke(player);
                if (player instanceof ServerPlayerEntity sp) sp.closeHandledScreen();
                return true;
            case BTN_TOGGLE_STOCKINGS:
                this.yuki.setStockingsOn(!this.yuki.areStockingsOn());
                return true;
            case BTN_ACTION_SLEEP:
                this.yuki.requestSleep(player);
                return true;
            case BTN_GATHER_FOOD:
                this.yuki.setGatherSelection(YukiEntity.GATHER_FOOD);
                return true;
            case BTN_GATHER_WOOD:
                this.yuki.setGatherSelection(YukiEntity.GATHER_WOOD);
                return true;
            case BTN_GATHER_STONE:
                this.yuki.setGatherSelection(YukiEntity.GATHER_STONE);
                return true;
            case BTN_GATHER_ORE:
                this.yuki.setGatherSelection(YukiEntity.GATHER_ORE);
                return true;
            case BTN_QTY_MINUS:
                this.yuki.setGatherTarget(Math.max(0, this.yuki.getGatherTarget() - 8));
                return true;
            case BTN_QTY_PLUS:
                this.yuki.setGatherTarget(Math.min(512, this.yuki.getGatherTarget() + 8));
                return true;
            case BTN_QTY_INF:
                this.yuki.setGatherTarget(0);
                return true;
            case BTN_QTY_8:
                this.yuki.setGatherTarget(8);
                return true;
            case BTN_QTY_16:
                this.yuki.setGatherTarget(16);
                return true;
            case BTN_QTY_32:
                this.yuki.setGatherTarget(32);
                return true;
            case BTN_QTY_64:
                this.yuki.setGatherTarget(64);
                return true;
            case BTN_GATHER_TOGGLE:
                this.yuki.toggleGathering(player);
                return true;
            default:
                if (id >= BTN_TALK_BASE && id < BTN_TALK_BASE + 6) {
                    this.yuki.handleConversation(player, id - BTN_TALK_BASE);
                    return true;
                }
                return false;
        }
    }

    @Override
    public ItemStack quickMove(PlayerEntity player, int index) {
        ItemStack result = ItemStack.EMPTY;
        Slot slot = this.slots.get(index);
        if (slot == null || !slot.hasStack()) {
            return result;
        }
        ItemStack original = slot.getStack();
        result = original.copy();

        if (index < 22) {
            // From Yuki armor / inventory -> player inventory
            if (!this.insertItem(original, 22, 58, true)) {
                return ItemStack.EMPTY;
            }
        } else {
            // From player inventory -> try matching empty Yuki armor slot first
            if (original.getItem() instanceof ArmorItem) {
                EquipmentSlot preferred = MobEntity.getPreferredEquipmentSlot(original);
                int armorIdx = -1;
                for (int i = 0; i < 4; i++) {
                    if (ARMOR_SLOTS[i] == preferred) {
                        armorIdx = i;
                        break;
                    }
                }
                if (armorIdx >= 0 && !this.slots.get(armorIdx).hasStack()) {
                    if (!this.insertItem(original, armorIdx, armorIdx + 1, false)) {
                        return ItemStack.EMPTY;
                    }
                }
            }
            if (!original.isEmpty() && !this.insertItem(original, 4, 22, false)) {
                if (index < 49) {
                    if (!this.insertItem(original, 49, 58, false)) {
                        return ItemStack.EMPTY;
                    }
                } else if (!this.insertItem(original, 22, 49, false)) {
                    return ItemStack.EMPTY;
                }
            }
        }

        if (original.isEmpty()) {
            slot.setStack(ItemStack.EMPTY);
        } else {
            slot.markDirty();
        }
        return result;
    }

    private class ToggleableSlot extends Slot {
        ToggleableSlot(Inventory inventory, int index, int x, int y) {
            super(inventory, index, x, y);
        }

        @Override
        public boolean isEnabled() {
            return activeTab == TAB_INVENTORY;
        }
    }

    private static class EquipmentBackingInventory implements Inventory {
        @Nullable
        private final YukiEntity yuki;

        EquipmentBackingInventory(@Nullable YukiEntity yuki) {
            this.yuki = yuki;
        }

        @Override
        public int size() {
            return 4;
        }

        @Override
        public boolean isEmpty() {
            if (yuki == null) return true;
            for (EquipmentSlot s : ARMOR_SLOTS) {
                if (!yuki.getEquippedStack(s).isEmpty()) return false;
            }
            return true;
        }

        @Override
        public ItemStack getStack(int slot) {
            if (yuki == null || slot < 0 || slot >= 4) return ItemStack.EMPTY;
            return yuki.getEquippedStack(ARMOR_SLOTS[slot]);
        }

        @Override
        public ItemStack removeStack(int slot, int amount) {
            ItemStack cur = getStack(slot);
            if (cur.isEmpty() || yuki == null) return ItemStack.EMPTY;
            ItemStack taken = cur.split(amount);
            if (cur.isEmpty()) {
                yuki.equipStack(ARMOR_SLOTS[slot], ItemStack.EMPTY);
            }
            markDirty();
            return taken;
        }

        @Override
        public ItemStack removeStack(int slot) {
            ItemStack cur = getStack(slot);
            if (yuki != null && slot >= 0 && slot < 4) {
                yuki.equipStack(ARMOR_SLOTS[slot], ItemStack.EMPTY);
            }
            markDirty();
            return cur;
        }

        @Override
        public void setStack(int slot, ItemStack stack) {
            if (yuki == null || slot < 0 || slot >= 4) return;
            yuki.equipStack(ARMOR_SLOTS[slot], stack);
            markDirty();
        }

        @Override
        public void markDirty() {
            // Synced automatically through EntityEquipmentUpdateS2CPacket
        }

        @Override
        public boolean canPlayerUse(PlayerEntity player) {
            return yuki != null && yuki.isAlive();
        }

        @Override
        public void clear() {
            if (yuki == null) return;
            for (EquipmentSlot s : ARMOR_SLOTS) {
                yuki.equipStack(s, ItemStack.EMPTY);
            }
        }
    }
}
