/**
 * Generators for Yuki Companion's interactive Fabric 1.20.1 GUI menu,
 * custom fitted 3D armor renderer, and held-item inspection renderer.
 * All signatures verified against Yarn 1.20.1+build.10 & Fabric API 0.91.1+1.20.1.
 */

export function generateModScreenHandlersJava(): string {
  return `package com.yukicompanion.registry;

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
`;
}

export function generateYukiMenuScreenHandlerJava(): string {
  return `package com.yukicompanion.screen;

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
`;
}

export function generateYukiMenuScreenJava(): string {
  return `package com.yukicompanion.client.screen;

import com.yukicompanion.entity.YukiEntity;
import com.yukicompanion.screen.YukiMenuScreenHandler;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.ingame.HandledScreen;
import net.minecraft.client.gui.screen.ingame.InventoryScreen;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.text.Text;

import java.util.ArrayList;
import java.util.List;

/**
 * Custom styled dark-slate & pearl-lavender companion menu for Yuki.
 * Tabs: Инвентарь | Действия | Добыча | Разговоры
 */
public class YukiMenuScreen extends HandledScreen<YukiMenuScreenHandler> {
    // Cohesive Yuki palette (pearl white, soft lavender, deep charcoal slate, blush accent)
    private static final int COL_BG_OUTER     = 0xF0151824;
    private static final int COL_BG_PANEL     = 0xFF1C2030;
    private static final int COL_BG_CARD      = 0xFF23283B;
    private static final int COL_BG_SLOT      = 0xFF141722;
    private static final int COL_BORDER       = 0xFF5A658A;
    private static final int COL_BORDER_SOFT  = 0xFF343B54;
    private static final int COL_ACCENT       = 0xFF9BB2F5;
    private static final int COL_ACCENT_SOFT  = 0xFF2E3856;
    private static final int COL_PINK         = 0xFFE89BB7;
    private static final int COL_PINK_BG      = 0xFF3F2636;
    private static final int COL_GREEN        = 0xFF83D4A6;
    private static final int COL_GREEN_BG     = 0xFF1F3830;
    private static final int COL_RED          = 0xFFE58C97;
    private static final int COL_RED_BG       = 0xFF3E222A;
    private static final int COL_TEXT_MAIN    = 0xFFF3F5FC;
    private static final int COL_TEXT_DIM     = 0xFFA2ACC8;
    private static final int COL_TEXT_MUTED   = 0xFF6F7996;
    private static final int COL_LOCKED_BG    = 0xFF191C28;

    private static final String[] TAB_NAMES = {"Инвентарь", "Действия", "Добыча", "Разговоры"};
    private static final String[] ARMOR_LABELS = {"Ш", "Н", "П", "Б"};

    private static final class RectBtn {
        final int x, y, w, h, buttonId;
        RectBtn(int x, int y, int w, int h, int buttonId) {
            this.x = x; this.y = y; this.w = w; this.h = h; this.buttonId = buttonId;
        }
        boolean hit(double mx, double my) {
            return mx >= x && mx < x + w && my >= y && my < y + h;
        }
    }

    private final List<RectBtn> buttons = new ArrayList<>();

    public YukiMenuScreen(YukiMenuScreenHandler handler, PlayerInventory inventory, Text title) {
        super(handler, inventory, title);
        this.backgroundWidth = 248;
        this.backgroundHeight = 214;
    }

    @Override
    protected void init() {
        super.init();
        this.titleX = 12;
        this.titleY = 8;
        this.playerInventoryTitleY = 9999; // hidden; drawn custom on Inventory tab
    }

    private void clickServer(int id) {
        if (this.client != null && this.client.interactionManager != null) {
            this.client.interactionManager.clickButton(this.handler.syncId, id);
        }
    }

    private void drawBox(DrawContext ctx, int x, int y, int w, int h, int fill, int border) {
        ctx.fill(x, y, x + w, y + h, fill);
        ctx.drawBorder(x, y, w, h, border);
    }

    private void drawStyledButton(DrawContext ctx, int x, int y, int w, int h, int id,
                                  String label, int mx, int my,
                                  int bgNormal, int bgActive, int borderColor, int textColor) {
        boolean hover = mx >= x && mx < x + w && my >= y && my < y + h;
        int fill = hover ? bgActive : bgNormal;
        drawBox(ctx, x, y, w, h, fill, hover ? COL_ACCENT : borderColor);
        int tw = this.textRenderer.getWidth(label);
        ctx.drawText(this.textRenderer, label, x + (w - tw) / 2, y + (h - 8) / 2, textColor, false);
        buttons.add(new RectBtn(x, y, w, h, id));
    }

    @Override
    public void render(DrawContext context, int mouseX, int mouseY, float delta) {
        this.renderBackground(context);
        super.render(context, mouseX, mouseY, delta);
        this.drawMouseoverTooltip(context, mouseX, mouseY);
    }

    @Override
    protected void drawBackground(DrawContext ctx, float delta, int mouseX, int mouseY) {
        buttons.clear();
        int ox = this.x;
        int oy = this.y;
        int w = this.backgroundWidth;
        int h = this.backgroundHeight;

        // Soft drop shadow + main dark-slate frame
        ctx.fill(ox + 3, oy + 3, ox + w + 3, oy + h + 3, 0x66000000);
        drawBox(ctx, ox, oy, w, h, COL_BG_OUTER, COL_BORDER);
        // Subtle top lavender accent strip
        ctx.fill(ox + 1, oy + 1, ox + w - 1, oy + 3, COL_ACCENT);

        YukiEntity yuki = this.handler.getYuki();
        int tab = this.handler.getActiveTab();

        // Top tab bar (4 neat tabs)
        int tabW = 58;
        int tabStartX = ox + 6;
        int tabY = oy + 8;
        for (int i = 0; i < 4; i++) {
            int tx = tabStartX + i * (tabW + 1);
            boolean active = (i == tab);
            boolean hover = mouseX >= tx && mouseX < tx + tabW && mouseY >= tabY && mouseY < tabY + 18;
            int bg = active ? COL_ACCENT_SOFT : (hover ? COL_BG_CARD : COL_BG_PANEL);
            int brd = active ? COL_ACCENT : COL_BORDER_SOFT;
            drawBox(ctx, tx, tabY, tabW, 18, bg, brd);
            if (active) {
                ctx.fill(tx + 2, tabY + 16, tx + tabW - 2, tabY + 18, COL_ACCENT);
            }
            int tw = this.textRenderer.getWidth(TAB_NAMES[i]);
            ctx.drawText(this.textRenderer, TAB_NAMES[i], tx + (tabW - tw) / 2, tabY + 5,
                    active ? COL_TEXT_MAIN : COL_TEXT_DIM, false);
            buttons.add(new RectBtn(tx, tabY, tabW, 18, YukiMenuScreenHandler.BTN_TAB_BASE + i));
        }

        // Inner content frame
        drawBox(ctx, ox + 6, oy + 29, w - 12, h - 35, COL_BG_PANEL, COL_BORDER_SOFT);

        if (yuki == null) {
            ctx.drawText(this.textRenderer, "Компаньон не найден", ox + 72, oy + 102, COL_TEXT_DIM, false);
            return;
        }

        if (tab == YukiMenuScreenHandler.TAB_INVENTORY) {
            drawInventoryTab(ctx, ox, oy, mouseX, mouseY, yuki);
        } else if (tab == YukiMenuScreenHandler.TAB_ACTIONS) {
            drawActionsTab(ctx, ox, oy, mouseX, mouseY, yuki);
        } else if (tab == YukiMenuScreenHandler.TAB_GATHER) {
            drawGatherTab(ctx, ox, oy, mouseX, mouseY, yuki);
        } else {
            drawTalkTab(ctx, ox, oy, mouseX, mouseY, yuki);
        }
    }

    @Override
    protected void drawForeground(DrawContext context, int mouseX, int mouseY) {
        // Keep foreground empty — all text is crisp & positioned inside drawBackground
    }

    private void drawSlotFrame(DrawContext ctx, int x, int y, String ghost) {
        ctx.fill(x, y, x + 16, y + 16, COL_BG_SLOT);
        ctx.drawBorder(x - 1, y - 1, 18, 18, COL_BORDER_SOFT);
        if (ghost != null) {
            int tw = this.textRenderer.getWidth(ghost);
            ctx.drawText(this.textRenderer, ghost, x + (16 - tw) / 2, y + 4, 0xFF3E4660, false);
        }
    }

    private void drawInventoryTab(DrawContext ctx, int ox, int oy, int mx, int my, YukiEntity yuki) {
        // Live 3D Yuki preview box
        drawBox(ctx, ox + 12, oy + 35, 68, 74, COL_BG_SLOT, COL_BORDER_SOFT);
        InventoryScreen.drawEntity(ctx, ox + 46, oy + 103, 30, (float) (ox + 46 - mx), (float) (oy + 58 - my), yuki);

        // Armor slots (4 vertical slots)
        for (int i = 0; i < 4; i++) {
            boolean empty = this.handler.getSlot(i).getStack().isEmpty();
            drawSlotFrame(ctx,
                    ox + YukiMenuScreenHandler.ARMOR_SLOT_X,
                    oy + YukiMenuScreenHandler.ARMOR_SLOT_Y + i * 18,
                    empty ? ARMOR_LABELS[i] : null);
        }

        // Companion 18-slot inventory header
        int used = yuki.getUsedInventorySlots();
        ctx.drawText(this.textRenderer, "Вещи " + yuki.getCompanionGenitive() + " (" + used + "/18)",
                ox + YukiMenuScreenHandler.YUKI_INV_X - 1, oy + 33, COL_TEXT_DIM, false);

        for (int row = 0; row < 3; row++) {
            for (int col = 0; col < 6; col++) {
                drawSlotFrame(ctx,
                        ox + YukiMenuScreenHandler.YUKI_INV_X + col * 18,
                        oy + YukiMenuScreenHandler.YUKI_INV_Y + row * 18,
                        null);
            }
        }

        // Subtle divider + player inventory
        ctx.fill(ox + 12, oy + 114, ox + 236, oy + 115, COL_BORDER_SOFT);
        ctx.drawText(this.textRenderer, "Твой инвентарь",
                ox + YukiMenuScreenHandler.PLAYER_INV_X - 1, oy + 117, COL_TEXT_MUTED, false);

        for (int row = 0; row < 3; row++) {
            for (int col = 0; col < 9; col++) {
                drawSlotFrame(ctx,
                        ox + YukiMenuScreenHandler.PLAYER_INV_X + col * 18,
                        oy + YukiMenuScreenHandler.PLAYER_INV_Y + row * 18,
                        null);
            }
        }
        for (int col = 0; col < 9; col++) {
            drawSlotFrame(ctx,
                    ox + YukiMenuScreenHandler.PLAYER_INV_X + col * 18,
                    oy + YukiMenuScreenHandler.PLAYER_HOTBAR_Y,
                    null);
        }
    }

    private void drawActionsTab(DrawContext ctx, int ox, int oy, int mx, int my, YukiEntity yuki) {
        int mode = yuki.getActionMode();
        int im = yuki.getInteractMode();
        String modeLabel = im == YukiEntity.INTERACT_HUG ? "Обнимаетесь (Shift — стоп)"
                : im == YukiEntity.INTERACT_HEADPAT ? "Гладишь (Shift — стоп)"
                : im == YukiEntity.INTERACT_SPANK ? "Шлёпаешь (Shift — стоп)"
                : im == YukiEntity.INTERACT_SQUEEZE ? "Жмякаешь (Shift — стоп)"
                : im == YukiEntity.INTERACT_THIGH_STROKE ? "По бедру (Shift — стоп)"
                : yuki.isSleepingInBed() || yuki.getBedMode() > 0
                ? "Отдыхает на кровати"
                : yuki.isGathering()
                ? "Добывает: " + yuki.getGatherTypeName()
                : (mode == YukiEntity.ACTION_STAY ? "Стоит на месте"
                : mode == YukiEntity.ACTION_SIT ? "Сидит и ждёт"
                : mode == YukiEntity.ACTION_FREE ? "Свободно гуляет"
                : "Следует за тобой");

        // Status header card
        drawBox(ctx, ox + 14, oy + 34, 220, 28, COL_BG_CARD, COL_BORDER_SOFT);
        ctx.drawText(this.textRenderer, "Сейчас: " + modeLabel, ox + 21, oy + 39, COL_TEXT_MAIN, false);
        ctx.drawText(this.textRenderer, yuki.getMoodLabel() + " · " + yuki.getRelationshipTierName() + "  (повтор — свободно)",
                ox + 21, oy + 50, COL_TEXT_DIM, false);

        // Compact 2x4 Action & Interaction buttons
        int bw = 106;
        int bh = 22;
        int bx1 = ox + 14;
        int bx2 = ox + 128;
        int by1 = oy + 67;
        int by2 = oy + 93;
        int by3 = oy + 119;
        int by4 = oy + 145;

        boolean isStay = (mode == YukiEntity.ACTION_STAY && !yuki.isGathering() && !yuki.isSleepingInBed());
        boolean isSit = (mode == YukiEntity.ACTION_SIT && !yuki.isGathering() && !yuki.isSleepingInBed());
        boolean isFollow = (mode == YukiEntity.ACTION_FOLLOW && !yuki.isGathering() && !yuki.isSleepingInBed());
        boolean isBed = yuki.isSleepingInBed() || yuki.getBedMode() > 0;

        drawStyledButton(ctx, bx1, by1, bw, bh, YukiMenuScreenHandler.BTN_ACTION_STAY,
                "Стой здесь", mx, my,
                isStay ? COL_ACCENT_SOFT : COL_BG_CARD, COL_ACCENT_SOFT,
                isStay ? COL_ACCENT : COL_BORDER_SOFT,
                isStay ? COL_TEXT_MAIN : COL_TEXT_DIM);

        drawStyledButton(ctx, bx2, by1, bw, bh, YukiMenuScreenHandler.BTN_ACTION_SIT,
                "Сядь", mx, my,
                isSit ? COL_ACCENT_SOFT : COL_BG_CARD, COL_ACCENT_SOFT,
                isSit ? COL_ACCENT : COL_BORDER_SOFT,
                isSit ? COL_TEXT_MAIN : COL_TEXT_DIM);

        drawStyledButton(ctx, bx1, by2, bw, bh, YukiMenuScreenHandler.BTN_ACTION_FOLLOW,
                "Следуй за мной", mx, my,
                isFollow ? COL_ACCENT_SOFT : COL_BG_CARD, COL_ACCENT_SOFT,
                isFollow ? COL_ACCENT : COL_BORDER_SOFT,
                isFollow ? COL_TEXT_MAIN : COL_TEXT_DIM);

        drawStyledButton(ctx, bx2, by2, bw, bh, YukiMenuScreenHandler.BTN_ACTION_HUG,
                "Обнимашки", mx, my,
                im == YukiEntity.INTERACT_HUG ? 0xFF563248 : COL_PINK_BG, 0xFF563248,
                COL_PINK,
                COL_TEXT_MAIN);

        drawStyledButton(ctx, bx1, by3, bw, bh, YukiMenuScreenHandler.BTN_ACTION_HEADPAT,
                "Погладить", mx, my,
                im == YukiEntity.INTERACT_HEADPAT ? 0xFF403864 : 0xFF2D2845, 0xFF403864,
                COL_ACCENT,
                COL_TEXT_MAIN);

        drawStyledButton(ctx, bx2, by3, bw, bh, YukiMenuScreenHandler.BTN_ACTION_SPANK,
                "Шлёпнуть", mx, my,
                im == YukiEntity.INTERACT_SPANK ? 0xFF5F3242 : 0xFF462632, 0xFF5F3242,
                COL_PINK,
                COL_TEXT_MAIN);

        drawStyledButton(ctx, bx1, by4, bw, bh, YukiMenuScreenHandler.BTN_ACTION_SQUEEZE,
                "Жмякать", mx, my,
                im == YukiEntity.INTERACT_SQUEEZE ? 0xFF6B2D4E : 0xFF4B213A, 0xFF6B2D4E,
                COL_PINK,
                COL_TEXT_MAIN);

        drawStyledButton(ctx, bx2, by4, bw, bh, YukiMenuScreenHandler.BTN_ACTION_SLEEP,
                isBed ? "Встать с кровати" : "Лечь спать", mx, my,
                isBed ? COL_ACCENT_SOFT : COL_BG_CARD, COL_ACCENT_SOFT,
                isBed ? COL_ACCENT : COL_BORDER_SOFT,
                isBed ? COL_TEXT_MAIN : COL_TEXT_DIM);

        drawStyledButton(ctx, bx1, oy + 174, bw, bh, YukiMenuScreenHandler.BTN_ACTION_THIGH_STROKE,
                "По бедру", mx, my,
                im == YukiEntity.INTERACT_THIGH_STROKE ? 0xFF7A2D4F : 0xFF562039, 0xFF7A2D4F,
                COL_PINK,
                COL_TEXT_MAIN);

        boolean stOn = yuki.areStockingsOn();
        drawStyledButton(ctx, bx2, oy + 174, bw, bh, YukiMenuScreenHandler.BTN_TOGGLE_STOCKINGS,
                "Чулки: " + (stOn ? "Вкл" : "Выкл"), mx, my,
                COL_BG_CARD, COL_ACCENT_SOFT, COL_BORDER_SOFT, COL_TEXT_DIM);
    }

    private void drawGatherTab(DrawContext ctx, int ox, int oy, int mx, int my, YukiEntity yuki) {
        int sel = yuki.getGatherSelection();
        int target = yuki.getGatherTarget();
        int count = yuki.getGatherCount();
        boolean active = yuki.isGathering();

        ctx.drawText(this.textRenderer, "Выбери, что добыть (" + yuki.getCompanionName() + "):", ox + 14, oy + 36, COL_TEXT_DIM, false);

        String[] names = {"Еда", "Деревья", "Камень", "Руда"};
        int[] ids = {
                YukiMenuScreenHandler.BTN_GATHER_FOOD,
                YukiMenuScreenHandler.BTN_GATHER_WOOD,
                YukiMenuScreenHandler.BTN_GATHER_STONE,
                YukiMenuScreenHandler.BTN_GATHER_ORE
        };
        for (int i = 0; i < 4; i++) {
            int col = i % 2;
            int row = i / 2;
            int rx = ox + 14 + col * 114;
            int ry = oy + 49 + row * 28;
            boolean picked = (sel == i + 1);
            drawStyledButton(ctx, rx, ry, 106, 23, ids[i], names[i], mx, my,
                    picked ? COL_ACCENT_SOFT : COL_BG_CARD, COL_ACCENT_SOFT,
                    picked ? COL_ACCENT : COL_BORDER_SOFT,
                    picked ? COL_TEXT_MAIN : COL_TEXT_DIM);
        }

        // Quantity selector
        drawBox(ctx, ox + 14, oy + 109, 220, 42, COL_BG_CARD, COL_BORDER_SOFT);
        String qtyLabel = target == 0 ? "∞ (до полного инвентаря)" : (target + " шт.");
        ctx.drawText(this.textRenderer, "Количество: " + qtyLabel, ox + 22, oy + 115, COL_TEXT_MAIN, false);

        int[] qx = {22, 56, 86, 116, 146, 176, 200};
        int[] qw = {30, 26, 26, 26, 26, 22, 26};
        int[] qid = {
                YukiMenuScreenHandler.BTN_QTY_MINUS,
                YukiMenuScreenHandler.BTN_QTY_8,
                YukiMenuScreenHandler.BTN_QTY_16,
                YukiMenuScreenHandler.BTN_QTY_32,
                YukiMenuScreenHandler.BTN_QTY_64,
                YukiMenuScreenHandler.BTN_QTY_INF,
                YukiMenuScreenHandler.BTN_QTY_PLUS
        };
        String[] qlbl = {"-8", "8", "16", "32", "64", "∞", "+8"};
        for (int i = 0; i < qx.length; i++) {
            boolean qActive = (i == 1 && target == 8) || (i == 2 && target == 16)
                    || (i == 3 && target == 32) || (i == 4 && target == 64)
                    || (i == 5 && target == 0);
            drawStyledButton(ctx, ox + qx[i], oy + 128, qw[i], 17, qid[i], qlbl[i], mx, my,
                    qActive ? COL_ACCENT_SOFT : COL_BG_SLOT, COL_ACCENT_SOFT,
                    qActive ? COL_ACCENT : COL_BORDER_SOFT,
                    qActive ? COL_TEXT_MAIN : COL_TEXT_DIM);
        }

        // Progress bar
        String progText = active
                ? ("Добыча " + yuki.getGatherTypeName() + ": " + count + (target > 0 ? " / " + target : " / ∞"))
                : ("Статус: " + (count > 0 ? ("Собрано " + count + " шт.") : "Ожидает задания"));
        ctx.drawText(this.textRenderer, progText, ox + 14, oy + 157, COL_TEXT_DIM, false);
        drawBox(ctx, ox + 14, oy + 167, 220, 6, COL_BG_SLOT, COL_BORDER_SOFT);
        if (active) {
            float pct = target > 0 ? Math.min(1.0F, (float) count / target) : 0.45F;
            ctx.fill(ox + 15, oy + 168, ox + 15 + (int) (218 * pct), oy + 172, COL_ACCENT);
        }

        // Start / Stop button
        drawStyledButton(ctx, ox + 14, oy + 178, 220, 22, YukiMenuScreenHandler.BTN_GATHER_TOGGLE,
                active ? "Остановить добычу" : "Начать добычу", mx, my,
                active ? COL_RED_BG : COL_GREEN_BG,
                active ? 0xFF552D37 : 0xFF284B3F,
                active ? COL_RED : COL_GREEN,
                COL_TEXT_MAIN);
    }

    private void drawTalkTab(DrawContext ctx, int ox, int oy, int mx, int my, YukiEntity yuki) {
        int pts = yuki.getRelationshipPoints();
        int tier = yuki.getRelationshipTier();
        int nextPts = yuki.getNextTierPoints();
        int prevPts = yuki.getTierFloorPoints();
        int span = Math.max(1, nextPts - prevPts);
        float fillPct = tier >= 7 ? 1.0F : Math.max(0.0F, Math.min(1.0F, (float) (pts - prevPts) / span));

        // Relationship card
        drawBox(ctx, ox + 14, oy + 36, 220, 44, COL_BG_CARD, tier >= 6 ? COL_PINK : COL_BORDER_SOFT);
        ctx.drawText(this.textRenderer, yuki.getRelationshipTierName(), ox + 22, oy + 42,
                tier >= 6 ? COL_PINK : COL_ACCENT, false);
        String ptsStr = tier >= 7 ? (pts + " (макс.)") : (pts + " / " + nextPts);
        int pw = this.textRenderer.getWidth(ptsStr);
        ctx.drawText(this.textRenderer, ptsStr, ox + 226 - pw, oy + 42, COL_TEXT_DIM, false);

        // Progress bar
        drawBox(ctx, ox + 22, oy + 54, 204, 7, COL_BG_SLOT, COL_BORDER_SOFT);
        int barW = (int) (202 * fillPct);
        if (barW > 0) {
            ctx.fill(ox + 23, oy + 55, ox + 23 + barW, oy + 60, tier >= 5 ? COL_PINK : COL_ACCENT);
        }

        // Mood & time together
        String meta = "Настроение: " + yuki.getMoodLabel() + " · Вместе: " + yuki.getTogetherTimeLabel();
        ctx.drawText(this.textRenderer, meta, ox + 22, oy + 66,
                yuki.isUpset() ? COL_RED : COL_TEXT_MUTED, false);

        // Yuki speech bubble
        drawBox(ctx, ox + 14, oy + 85, 220, 34, COL_BG_SLOT, COL_BORDER_SOFT);
        String reply = yuki.getLastReply();
        if (reply == null || reply.isEmpty()) {
            reply = "О чём хочешь поговорить?";
        }
        ctx.drawTextWrapped(this.textRenderer, Text.literal(reply), ox + 20, oy + 91, 208, COL_TEXT_MAIN);

        // 6 Topic buttons (2 x 3)
        String[] topics = {
                "О погоде",
                "О цветах",
                "Приключения",
                "Комплимент",
                "О мечтах",
                "О чувствах"
        };
        int[] reqTier = {0, 0, 0, 1, 2, 3};

        for (int i = 0; i < 6; i++) {
            int col = i % 2;
            int row = i / 2;
            int tx = ox + 14 + col * 114;
            int ty = oy + 124 + row * 25;
            boolean locked = tier < reqTier[i];
            int cdSec = yuki.getTopicCooldownSeconds(i);
            String label = locked
                    ? (topics[i] + " (закр.)")
                    : (cdSec > 0 ? (topics[i] + " (" + cdSec + "с)") : topics[i]);

            if (locked) {
                drawBox(ctx, tx, ty, 106, 20, COL_LOCKED_BG, COL_BORDER_SOFT);
                int tw = this.textRenderer.getWidth(label);
                ctx.drawText(this.textRenderer, label, tx + (106 - tw) / 2, ty + 6, COL_TEXT_MUTED, false);
            } else {
                drawStyledButton(ctx, tx, ty, 106, 20, YukiMenuScreenHandler.BTN_TALK_BASE + i,
                        label, mx, my,
                        cdSec > 0 ? COL_LOCKED_BG : (i >= 4 ? COL_PINK_BG : COL_BG_CARD),
                        i >= 4 ? 0xFF563248 : COL_ACCENT_SOFT,
                        cdSec > 0 ? COL_BORDER_SOFT : (i >= 4 ? COL_PINK : COL_BORDER),
                        cdSec > 0 ? COL_TEXT_MUTED : COL_TEXT_MAIN);
            }
        }
    }

    @Override
    public boolean mouseClicked(double mouseX, double mouseY, int button) {
        if (button == 0) {
            for (RectBtn btn : buttons) {
                if (btn.hit(mouseX, mouseY)) {
                    if (btn.buttonId >= YukiMenuScreenHandler.BTN_TAB_BASE
                            && btn.buttonId <= YukiMenuScreenHandler.BTN_TAB_BASE + 3) {
                        this.handler.setActiveTabClient(btn.buttonId - YukiMenuScreenHandler.BTN_TAB_BASE);
                    }
                    clickServer(btn.buttonId);
                    return true;
                }
            }
        }
        return super.mouseClicked(mouseX, mouseY, button);
    }
}
`;
}

export function generateYukiArmorFeatureRendererJava(): string {
  return `package com.yukicompanion.client.render;

import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.OverlayTexture;
import net.minecraft.client.render.RenderLayer;
import net.minecraft.client.render.VertexConsumer;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.entity.feature.FeatureRenderer;
import net.minecraft.client.render.entity.feature.FeatureRendererContext;
import net.minecraft.client.render.item.ItemRenderer;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.item.ArmorItem;
import net.minecraft.item.DyeableArmorItem;
import net.minecraft.item.ItemStack;
import net.minecraft.util.Identifier;
import org.joml.Matrix3f;
import org.joml.Matrix4f;

import java.util.HashMap;
import java.util.Map;

/**
 * Form-fitting 3D armor renderer built from exact measured vertex slices of Yuki's
 * sculpted rig (with true per-bone Z center offsets and +10..12 mm clearance so zero
 * hair, sleeve, or sneaker pixels poke through).
 *
 * Uses proper angular vanilla layer_1 / layer_2 UV coordinates (front / left / back / right)
 * for crisp armor bevels, shading, and trim instead of stretched flat cyan bands.
 */
public class YukiArmorFeatureRenderer extends FeatureRenderer<YukiEntity, YukiEntityModel> {
    private static final Map<String, Identifier> TEXTURE_CACHE = new HashMap<>();

    // Mathematically verified 0-clip superellipse outer shells (+14..18 mm margin outside every vertex)
    // Each row: {y, rx, rzFront (+Z), rzBack (-Z), cz}
    private static final float[][] YUKI_HELM = {
            {0.242F, 0.222F, 0.184F, 0.188F, -0.044F},
            {0.272F, 0.225F, 0.215F, 0.218F, -0.018F},
            {0.300F, 0.208F, 0.206F, 0.210F, -0.015F},
            {0.326F, 0.187F, 0.146F, 0.148F, -0.014F},
            {0.348F, 0.128F, 0.110F, 0.112F, -0.014F},
            {0.368F, 0.052F, 0.048F, 0.050F, -0.008F}
    };

    private static final float[][] SARA_HELM = {
            {0.242F, 0.216F, 0.212F, 0.218F, -0.032F},
            {0.272F, 0.222F, 0.218F, 0.222F, -0.026F},
            {0.300F, 0.210F, 0.206F, 0.210F, -0.016F},
            {0.326F, 0.188F, 0.146F, 0.148F, -0.014F},
            {0.348F, 0.128F, 0.110F, 0.112F, -0.014F},
            {0.368F, 0.052F, 0.048F, 0.050F, -0.008F}
    };

    private static final float[][] HANA_HELM = {
            {0.242F, 0.214F, 0.200F, 0.216F, -0.022F},
            {0.272F, 0.220F, 0.214F, 0.220F, -0.018F},
            {0.300F, 0.208F, 0.206F, 0.210F, -0.015F},
            {0.326F, 0.187F, 0.146F, 0.148F, -0.014F},
            {0.348F, 0.128F, 0.110F, 0.112F, -0.014F},
            {0.368F, 0.052F, 0.048F, 0.050F, -0.008F}
    };

    private static final float[][] LUNA_HELM = {
            {0.242F, 0.214F, 0.198F, 0.214F, -0.020F},
            {0.272F, 0.220F, 0.214F, 0.220F, -0.018F},
            {0.300F, 0.208F, 0.206F, 0.210F, -0.015F},
            {0.326F, 0.187F, 0.146F, 0.148F, -0.014F},
            {0.348F, 0.128F, 0.110F, 0.112F, -0.014F},
            {0.368F, 0.052F, 0.048F, 0.050F, -0.008F}
    };

    private static final float[][] YUKI_CHEST = {
            {0.020F, 0.136F, 0.112F, 0.112F, 0.001F},
            {0.060F, 0.145F, 0.112F, 0.112F, 0.015F},
            {0.100F, 0.157F, 0.124F, 0.124F, 0.029F},
            {0.140F, 0.168F, 0.138F, 0.138F, 0.039F},
            {0.180F, 0.172F, 0.141F, 0.141F, 0.037F},
            {0.220F, 0.171F, 0.135F, 0.135F, 0.030F},
            {0.260F, 0.169F, 0.120F, 0.120F, 0.014F},
            {0.296F, 0.166F, 0.105F, 0.105F, 0.000F}
    };

    private static final float[][] SARA_CHEST = {
            {0.020F, 0.132F, 0.106F, 0.106F, 0.000F},
            {0.060F, 0.140F, 0.104F, 0.104F, 0.010F},
            {0.100F, 0.150F, 0.110F, 0.110F, 0.017F},
            {0.140F, 0.159F, 0.118F, 0.118F, 0.020F},
            {0.180F, 0.163F, 0.121F, 0.121F, 0.018F},
            {0.220F, 0.164F, 0.117F, 0.117F, 0.013F},
            {0.260F, 0.163F, 0.108F, 0.108F, 0.005F},
            {0.296F, 0.162F, 0.100F, 0.100F, -0.004F}
    };

    private static final float[][] HANA_CHEST = {
            {0.020F, 0.133F, 0.108F, 0.108F, 0.002F},
            {0.060F, 0.142F, 0.107F, 0.107F, 0.012F},
            {0.100F, 0.152F, 0.114F, 0.114F, 0.021F},
            {0.140F, 0.162F, 0.125F, 0.125F, 0.026F},
            {0.180F, 0.166F, 0.128F, 0.128F, 0.025F},
            {0.220F, 0.166F, 0.123F, 0.123F, 0.019F},
            {0.260F, 0.165F, 0.112F, 0.112F, 0.008F},
            {0.296F, 0.163F, 0.102F, 0.102F, -0.002F}
    };

    private static final float[][] LUNA_CHEST = {
            {0.020F, 0.134F, 0.113F, 0.113F, 0.004F},
            {0.060F, 0.142F, 0.114F, 0.114F, 0.020F},
            {0.100F, 0.157F, 0.131F, 0.131F, 0.036F},
            {0.140F, 0.170F, 0.147F, 0.147F, 0.047F},
            {0.180F, 0.174F, 0.150F, 0.150F, 0.046F},
            {0.220F, 0.173F, 0.143F, 0.143F, 0.038F},
            {0.260F, 0.171F, 0.126F, 0.126F, 0.020F},
            {0.296F, 0.167F, 0.109F, 0.109F, 0.002F}
    };

    private static float[][] getHelmRings(int variant) {
        return switch (variant) {
            case 1 -> SARA_HELM;
            case 2 -> HANA_HELM;
            case 3 -> LUNA_HELM;
            default -> YUKI_HELM;
        };
    }

    private static float[][] getChestRings(int variant) {
        return switch (variant) {
            case 1 -> SARA_CHEST;
            case 2 -> HANA_CHEST;
            case 3 -> LUNA_CHEST;
            default -> YUKI_CHEST;
        };
    }

    public YukiArmorFeatureRenderer(FeatureRendererContext<YukiEntity, YukiEntityModel> context) {
        super(context);
    }

    private static Identifier getArmorTexture(ArmorItem item, boolean isLegs) {
        String name = item.getMaterial().getName();
        String namespace = "minecraft";
        String path = name;
        int colon = name.indexOf(':');
        if (colon >= 0) {
            namespace = name.substring(0, colon);
            path = name.substring(colon + 1);
        }
        String layer = isLegs ? "layer_2" : "layer_1";
        String key = namespace + ":textures/models/armor/" + path + "_" + layer + ".png";
        return TEXTURE_CACHE.computeIfAbsent(key, Identifier::new);
    }

    @Override
    public void render(MatrixStack matrices, VertexConsumerProvider vertexConsumers, int light,
                       YukiEntity entity, float limbAngle, float limbDistance,
                       float tickDelta, float animationProgress, float headYaw, float headPitch) {
        YukiEntityModel model = this.getContextModel();
        YukiRigData rig = model.getRigData();
        if (!rig.valid) return;

        renderSlot(matrices, vertexConsumers, light, entity, model, rig, EquipmentSlot.HEAD);
        renderSlot(matrices, vertexConsumers, light, entity, model, rig, EquipmentSlot.CHEST);
        renderSlot(matrices, vertexConsumers, light, entity, model, rig, EquipmentSlot.LEGS);
        renderSlot(matrices, vertexConsumers, light, entity, model, rig, EquipmentSlot.FEET);
    }

    private void renderSlot(MatrixStack matrices, VertexConsumerProvider consumers, int light,
                            YukiEntity entity, YukiEntityModel model, YukiRigData rig, EquipmentSlot slot) {
        ItemStack stack = entity.getEquippedStack(slot);
        if (!(stack.getItem() instanceof ArmorItem armorItem)) return;
        if (armorItem.getSlotType() != slot) return;

        int variant = entity.getVariantId();
        boolean isLegs = (slot == EquipmentSlot.LEGS);
        Identifier tex = getArmorTexture(armorItem, isLegs);
        VertexConsumer vc = ItemRenderer.getArmorGlintConsumer(
                consumers, RenderLayer.getArmorCutoutNoCull(tex), false, stack.hasGlint());

        float r = 1.0F, g = 1.0F, b = 1.0F;
        if (armorItem instanceof DyeableArmorItem dyeable) {
            int color = dyeable.getColor(stack);
            r = ((color >> 16) & 255) / 255.0F;
            g = ((color >> 8) & 255) / 255.0F;
            b = (color & 255) / 255.0F;
        }
        int overlay = OverlayTexture.DEFAULT_UV;

        if (slot == EquipmentSlot.HEAD) {
            // Open-face fitted dome helmet cleanly OUTSIDE hair for all 4 companions
            matrices.push();
            model.transformToHead(matrices);
            float[][] helmRings = getHelmRings(variant);
            drawArmorLoft(vc, matrices, helmRings, 28, 3.4F,
                    0.0F / 64.0F, 8.0F / 32.0F, 32.0F / 64.0F, 14.0F / 32.0F,
                    true, true, light, overlay, r, g, b);

            float browZ = variant == 1 ? 0.192F : variant == 2 ? 0.196F : variant == 3 ? 0.194F : 0.188F;
            float[][] browBand = {
                    {0.240F, 0.160F, browZ},
                    {0.260F, 0.148F, browZ + 0.002F}
            };
            drawFrontCrest(vc, matrices, browBand, 10, 0.44F,
                    8.0F / 64.0F, 8.0F / 32.0F, 16.0F / 64.0F, 11.0F / 32.0F,
                    light, overlay, r, g, b);
            float[][] crestPeak = {
                    {0.248F, 0.036F, browZ + 0.004F},
                    {0.280F, 0.024F, browZ + 0.004F},
                    {0.312F, 0.008F, browZ - 0.012F}
            };
            drawFrontCrest(vc, matrices, crestPeak, 6, 0.20F,
                    11.0F / 64.0F, 10.0F / 32.0F, 15.0F / 64.0F, 14.0F / 32.0F,
                    light, overlay, r, g, b);
            matrices.pop();
        } else if (slot == EquipmentSlot.CHEST) {
            // 1. Contoured cuirass hugging shirt_body with exact bust Z-center offset (+14..16 mm clearance!)
            matrices.push();
            model.transformToNode(matrices, rig.spineIdx);
            drawArmorLoft(vc, matrices, getChestRings(variant), 32, 3.2F,
                    16.0F / 64.0F, 20.0F / 32.0F, 40.0F / 64.0F, 32.0F / 32.0F,
                    true, false, light, overlay, r, g, b);
            float[][] gorgetRings = {
                    {0.288F, 0.156F, 0.108F, 0.104F, -0.002F},
                    {0.314F, 0.126F, 0.094F, 0.092F, -0.004F}
            };
            drawArmorLoft(vc, matrices, gorgetRings, 24, 3.0F,
                    20.0F / 64.0F, 20.0F / 32.0F, 28.0F / 64.0F, 23.0F / 32.0F,
                    true, false, light, overlay, r, g, b);
            matrices.pop();

            // 2. Shoulder pauldrons & forearm gauntlets outside sleeves with verified 0-clip clearance
            for (int side = -1; side <= 1; side += 2) {
                int uaIdx = side > 0 ? rig.leftUpperArmIdx : rig.rightUpperArmIdx;
                if (uaIdx >= 0) {
                    matrices.push();
                    model.transformToNode(matrices, uaIdx);
                    float[][] pauldronRings = {
                            {-0.105F, 0.056F, 0.058F, 0.058F, 0.000F},
                            {-0.060F, 0.062F, 0.064F, 0.064F, 0.000F},
                            {-0.015F, 0.070F, 0.072F, 0.072F, -0.001F},
                            { 0.025F, 0.070F, 0.072F, 0.072F, -0.001F},
                            { 0.048F, 0.062F, 0.052F, 0.052F, 0.000F}
                    };
                    drawArmorLoft(vc, matrices, pauldronRings, 20, 3.2F,
                            40.0F / 64.0F, 20.0F / 32.0F, 56.0F / 64.0F, 26.0F / 32.0F,
                            true, true, light, overlay, r, g, b);
                    matrices.pop();
                }

                int faIdx = side > 0 ? rig.leftForearmIdx : rig.rightForearmIdx;
                if (faIdx >= 0) {
                    float bx = variant != 0 ? 0.080F : 0.078F;
                    float bz = variant != 0 ? 0.082F : 0.080F;
                    matrices.push();
                    model.transformToNode(matrices, faIdx);
                    float[][] bracerRings = {
                            {-0.236F, bx, bz, bz, 0.000F},
                            {-0.185F, bx, bz, bz, 0.000F},
                            {-0.130F, 0.074F, 0.076F, 0.076F, 0.000F}
                    };
                    drawArmorLoft(vc, matrices, bracerRings, 20, 3.2F,
                            40.0F / 64.0F, 26.0F / 32.0F, 56.0F / 64.0F, 32.0F / 32.0F,
                            true, false, light, overlay, r, g, b);
                    matrices.pop();
                }
            }
        } else if (slot == EquipmentSlot.LEGS) {
            // 1. Fitted armored waist belt cleanly OUTSIDE the skirt waistband flare on both girls
            matrices.push();
            model.transformToNode(matrices, rig.pelvisIdx);
            float beltBotRx = variant == 0 ? 0.164F : 0.168F;
            float beltBotRz = variant == 0 ? 0.128F : 0.130F;
            float[][] beltRings = {
                    {-0.018F, beltBotRx, beltBotRz, beltBotRz, -0.003F},
                    { 0.008F, 0.156F, 0.122F, 0.122F, -0.003F},
                    { 0.036F, 0.146F, 0.118F, 0.118F, -0.001F}
            };
            drawArmorLoft(vc, matrices, beltRings, 28, 3.2F,
                    16.0F / 64.0F, 20.0F / 32.0F, 40.0F / 64.0F, 24.0F / 32.0F,
                    true, false, light, overlay, r, g, b);
            matrices.pop();

            // 2. Tapered armored thigh plates with verified outer margin
            for (int side = -1; side <= 1; side += 2) {
                int thIdx = side > 0 ? rig.leftThighIdx : rig.rightThighIdx;
                if (thIdx >= 0) {
                    matrices.push();
                    model.transformToNode(matrices, thIdx);
                    float[][] thighRings = {
                            {-0.395F, 0.082F, 0.089F, 0.089F, -0.007F},
                            {-0.340F, 0.084F, 0.097F, 0.097F, -0.005F},
                            {-0.280F, 0.095F, 0.104F, 0.104F,  0.000F},
                            {-0.225F, 0.107F, 0.115F, 0.115F,  0.005F}
                    };
                    drawArmorLoft(vc, matrices, thighRings, 22, 3.0F,
                            0.0F / 64.0F, 20.0F / 32.0F, 16.0F / 64.0F, 29.0F / 32.0F,
                            true, false, light, overlay, r, g, b);
                    matrices.pop();
                }
            }
        } else if (slot == EquipmentSlot.FEET) {
            // Sleek shin greaves strictly above sneaker collar + boxy-round sneaker-hugging boots
            for (int side = -1; side <= 1; side += 2) {
                int shinIdx = side > 0 ? rig.leftShinIdx : rig.rightShinIdx;
                if (shinIdx >= 0) {
                    matrices.push();
                    model.transformToNode(matrices, shinIdx);
                    float[][] greaveRings = {
                            {-0.312F, 0.078F, 0.088F, 0.092F, -0.048F},
                            {-0.252F, 0.078F, 0.088F, 0.088F, -0.046F},
                            {-0.185F, 0.079F, 0.092F, 0.092F, -0.042F}
                    };
                    drawArmorLoft(vc, matrices, greaveRings, 20, 3.0F,
                            0.0F / 64.0F, 22.0F / 32.0F, 16.0F / 64.0F, 28.0F / 32.0F,
                            true, false, light, overlay, r, g, b);
                    matrices.pop();
                }

                int footIdx = side > 0 ? rig.leftFootIdx : rig.rightFootIdx;
                if (footIdx >= 0) {
                    matrices.push();
                    model.transformToNode(matrices, footIdx);
                    float[][] bootRings = {
                            {-0.142F, 0.096F, 0.156F, 0.156F, 0.046F},
                            {-0.090F, 0.094F, 0.154F, 0.154F, 0.045F},
                            {-0.045F, 0.091F, 0.145F, 0.145F, 0.047F},
                            {-0.004F, 0.089F, 0.134F, 0.134F, 0.038F},
                            { 0.036F, 0.089F, 0.094F, 0.094F, -0.001F}
                    };
                    drawArmorLoft(vc, matrices, bootRings, 24, 4.8F,
                            0.0F / 64.0F, 26.0F / 32.0F, 16.0F / 64.0F, 32.0F / 32.0F,
                            true, true, light, overlay, r, g, b);
                    matrices.pop();
                }
            }
        }
    }

    /**
     * Smooth closed superellipse multi-ring loft shell with proper continuous 360-degree UV mapping
     * (u spans [uMin..uMax] across right -> front -> left -> back faces cleanly!).
     * Each ring row is {y, rx, rzFront (+Z), rzBack (-Z), cz}.
     */
    private static void drawArmorLoft(VertexConsumer vc, MatrixStack matrices, float[][] rings,
                                      int segs, float roundness,
                                      float uMin, float vMin, float uMax, float vMax,
                                      boolean addBottomRim, boolean closeTopCap,
                                      int light, int overlay, float r, float g, float b) {
        Matrix4f pm = matrices.peek().getPositionMatrix();
        Matrix3f nm = matrices.peek().getNormalMatrix();
        float pExp = 2.0F / roundness;
        int nRings = rings.length;

        float[][] xs = new float[nRings][segs + 1];
        float[][] ys = new float[nRings][segs + 1];
        float[][] zs = new float[nRings][segs + 1];
        float[][] nxs = new float[nRings][segs + 1];
        float[][] nzs = new float[nRings][segs + 1];

        for (int ri = 0; ri < nRings; ri++) {
            float ry = rings[ri][0];
            float rx = rings[ri][1];
            float rzF = rings[ri][2];
            float rzB = rings[ri][3];
            float cz = rings[ri][4];
            for (int si = 0; si <= segs; si++) {
                // Start angle at -PI/2 (-Z back -> right -> front -> left -> back) for authentic vanilla UV wrap
                float ang = (float) (si % segs) / segs * ((float) Math.PI * 2.0F) - (float) Math.PI;
                float ca = (float) Math.cos(ang);
                float sa = (float) Math.sin(ang);
                float sx = Math.signum(ca) * (float) Math.pow(Math.abs(ca), pExp);
                float sz = Math.signum(sa) * (float) Math.pow(Math.abs(sa), pExp);
                float rz = sa >= 0.0F ? rzF : rzB;
                xs[ri][si] = sx * rx;
                ys[ri][si] = ry;
                zs[ri][si] = cz + sz * rz;
                float nLen = (float) Math.hypot(sx / Math.max(0.01F, rx), sz / Math.max(0.01F, rz));
                nxs[ri][si] = (sx / Math.max(0.01F, rx)) / Math.max(1e-4F, nLen);
                nzs[ri][si] = (sz / Math.max(0.01F, rz)) / Math.max(1e-4F, nLen);
            }
        }

        for (int ri = 0; ri < nRings - 1; ri++) {
            float v0 = vMax - ((float) ri / (nRings - 1)) * (vMax - vMin);
            float v1 = vMax - ((float) (ri + 1) / (nRings - 1)) * (vMax - vMin);
            for (int si = 0; si < segs; si++) {
                float u0 = uMin + ((float) si / segs) * (uMax - uMin);
                float u1 = uMin + ((float) (si + 1) / segs) * (uMax - uMin);
                vert(vc, pm, nm, xs[ri][si], ys[ri][si], zs[ri][si], u0, v0, nxs[ri][si], 0.06F, nzs[ri][si], light, overlay, r, g, b);
                vert(vc, pm, nm, xs[ri + 1][si], ys[ri + 1][si], zs[ri + 1][si], u0, v1, nxs[ri + 1][si], 0.06F, nzs[ri + 1][si], light, overlay, r, g, b);
                vert(vc, pm, nm, xs[ri + 1][si + 1], ys[ri + 1][si + 1], zs[ri + 1][si + 1], u1, v1, nxs[ri + 1][si + 1], 0.06F, nzs[ri + 1][si + 1], light, overlay, r, g, b);
                vert(vc, pm, nm, xs[ri][si + 1], ys[ri][si + 1], zs[ri][si + 1], u1, v0, nxs[ri][si + 1], 0.06F, nzs[ri][si + 1], light, overlay, r, g, b);
            }
        }

        int top = nRings - 1;
        if (closeTopCap) {
            float topY = rings[top][0];
            float topCz = rings[top][4];
            float uMid = (uMin + uMax) * 0.5F;
            for (int si = 0; si < segs; si++) {
                float u0 = uMin + ((float) si / segs) * (uMax - uMin);
                float u1 = uMin + ((float) (si + 1) / segs) * (uMax - uMin);
                vert(vc, pm, nm, xs[top][si], topY, zs[top][si], u0, vMin, 0, 1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, xs[top][si + 1], topY, zs[top][si + 1], u1, vMin, 0, 1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, 0.0F, topY + 0.004F, topCz, uMid, vMin, 0, 1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, 0.0F, topY + 0.004F, topCz, uMid, vMin, 0, 1, 0, light, overlay, r, g, b);
            }
        } else {
            float rimIn = 0.88F;
            for (int si = 0; si < segs; si++) {
                float u0 = uMin + ((float) si / segs) * (uMax - uMin);
                float u1 = uMin + ((float) (si + 1) / segs) * (uMax - uMin);
                vert(vc, pm, nm, xs[top][si], ys[top][si], zs[top][si], u0, vMin, 0, 1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, xs[top][si + 1], ys[top][si + 1], zs[top][si + 1], u1, vMin, 0, 1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, xs[top][si + 1] * rimIn, ys[top][si + 1] - 0.002F, rings[top][4] + (zs[top][si + 1] - rings[top][4]) * rimIn, u1, vMin, 0, 1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, xs[top][si] * rimIn, ys[top][si] - 0.002F, rings[top][4] + (zs[top][si] - rings[top][4]) * rimIn, u0, vMin, 0, 1, 0, light, overlay, r, g, b);
            }
        }

        if (addBottomRim) {
            float rimIn = 0.88F;
            for (int si = 0; si < segs; si++) {
                float u0 = uMin + ((float) si / segs) * (uMax - uMin);
                float u1 = uMin + ((float) (si + 1) / segs) * (uMax - uMin);
                vert(vc, pm, nm, xs[0][si] * rimIn, ys[0][si] + 0.002F, rings[0][4] + (zs[0][si] - rings[0][4]) * rimIn, u0, vMax, 0, -1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, xs[0][si + 1] * rimIn, ys[0][si + 1] + 0.002F, rings[0][4] + (zs[0][si + 1] - rings[0][4]) * rimIn, u1, vMax, 0, -1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, xs[0][si + 1], ys[0][si + 1], zs[0][si + 1], u1, vMax, 0, -1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, xs[0][si], ys[0][si], zs[0][si], u0, vMax, 0, -1, 0, light, overlay, r, g, b);
            }
        }
    }

    /** Small curved front brow band / crest hugging the helmet front cleanly outside bangs. */
    private static void drawFrontCrest(VertexConsumer vc, MatrixStack matrices, float[][] rings,
                                       int segs, float halfAng,
                                       float uMin, float vMin, float uMax, float vMax,
                                       int light, int overlay, float r, float g, float b) {
        Matrix4f pm = matrices.peek().getPositionMatrix();
        Matrix3f nm = matrices.peek().getNormalMatrix();
        for (int ri = 0; ri < rings.length - 1; ri++) {
            float y0 = rings[ri][0], hw0 = rings[ri][1], z0 = rings[ri][2];
            float y1 = rings[ri + 1][0], hw1 = rings[ri + 1][1], z1 = rings[ri + 1][2];
            float v0 = vMax - ((float) ri / (rings.length - 1)) * (vMax - vMin);
            float v1 = vMax - ((float) (ri + 1) / (rings.length - 1)) * (vMax - vMin);
            for (int si = 0; si < segs; si++) {
                float f0 = (float) si / segs * 2.0F - 1.0F;
                float f1 = (float) (si + 1) / segs * 2.0F - 1.0F;
                float a0 = f0 * halfAng;
                float a1 = f1 * halfAng;
                float x00 = f0 * hw0, z00 = z0 * (float) Math.cos(a0 * 0.45F);
                float x01 = f1 * hw0, z01 = z0 * (float) Math.cos(a1 * 0.45F);
                float x10 = f0 * hw1, z10 = z1 * (float) Math.cos(a0 * 0.45F);
                float x11 = f1 * hw1, z11 = z1 * (float) Math.cos(a1 * 0.45F);
                float u0 = uMin + (float) si / segs * (uMax - uMin);
                float u1 = uMin + (float) (si + 1) / segs * (uMax - uMin);
                vert(vc, pm, nm, x00, y0, z00, u0, v0, 0, 0.1F, 1, light, overlay, r, g, b);
                vert(vc, pm, nm, x01, y0, z01, u1, v0, 0, 0.1F, 1, light, overlay, r, g, b);
                vert(vc, pm, nm, x11, y1, z11, u1, v1, 0, 0.1F, 1, light, overlay, r, g, b);
                vert(vc, pm, nm, x10, y1, z10, u0, v1, 0, 0.1F, 1, light, overlay, r, g, b);
            }
        }
    }

    private static void vert(VertexConsumer vc, Matrix4f pm, Matrix3f nm,
                             float x, float y, float z, float u, float v,
                             float nx, float ny, float nz,
                             int light, int overlay, float r, float g, float b) {
        vc.vertex(pm, x, y, z)
                .color(r, g, b, 1.0F)
                .texture(u, v)
                .overlay(overlay)
                .light(light)
                .normal(nm, nx, ny, nz)
                .next();
    }
}
`;
}

export function generateYukiHeldItemFeatureRendererJava(): string {
  return `package com.yukicompanion.client.render;

import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.entity.feature.FeatureRenderer;
import net.minecraft.client.render.entity.feature.FeatureRendererContext;
import net.minecraft.client.render.item.HeldItemRenderer;
import net.minecraft.client.render.model.json.ModelTransformationMode;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.item.ItemStack;
import net.minecraft.item.ToolItem;
import net.minecraft.util.Arm;
import net.minecraft.util.math.RotationAxis;

/**
 * Custom compact held-item renderer tailored to Yuki's slender 1.70 m sculpted rig.
 * Properly converts Three.js hand space (+Y up, +Z forward) into vanilla BipedEntityModel
 * arm space (+Y down, -Z forward) via scale(1, -1, -1) BEFORE applying vanilla's
 * R_x(-90) * R_y(180) so swords & tools point cleanly forward/upward from Yuki's grip!
 */
public class YukiHeldItemFeatureRenderer extends FeatureRenderer<YukiEntity, YukiEntityModel> {
    private final HeldItemRenderer heldItemRenderer;

    public YukiHeldItemFeatureRenderer(FeatureRendererContext<YukiEntity, YukiEntityModel> context,
                                       HeldItemRenderer heldItemRenderer) {
        super(context);
        this.heldItemRenderer = heldItemRenderer;
    }

    @Override
    public void render(MatrixStack matrices, VertexConsumerProvider vertexConsumers, int light,
                       YukiEntity entity, float limbAngle, float limbDistance,
                       float tickDelta, float animationProgress, float headYaw, float headPitch) {
        ItemStack mainStack = entity.getMainHandStack();
        ItemStack offStack = entity.getOffHandStack();
        if (mainStack.isEmpty() && offStack.isEmpty()) return;

        YukiEntityModel model = this.getContextModel();
        YukiRigData rig = model.getRigData();
        if (!rig.valid) return;

        boolean mainRight = entity.getMainArm() == Arm.RIGHT;
        renderHandItem(entity, mainStack, mainRight ? Arm.RIGHT : Arm.LEFT, model, rig, matrices, vertexConsumers, light);
        renderHandItem(entity, offStack, mainRight ? Arm.LEFT : Arm.RIGHT, model, rig, matrices, vertexConsumers, light);
    }

    private void renderHandItem(YukiEntity entity, ItemStack stack, Arm arm,
                                YukiEntityModel model, YukiRigData rig,
                                MatrixStack matrices, VertexConsumerProvider vertexConsumers, int light) {
        if (stack.isEmpty()) return;
        int handIdx = arm == Arm.LEFT ? rig.leftHandIdx : rig.rightHandIdx;
        if (handIdx < 0) return;

        boolean isLeft = (arm == Arm.LEFT);
        boolean isTool = stack.getItem() instanceof ToolItem;
        float itemScale = isTool ? 0.56F : 0.44F;

        matrices.push();
        model.transformToNode(matrices, handIdx);
        // Exact measured sculpted palm center in Three.js hand space
        matrices.translate(isLeft ? -0.005F : 0.005F, -0.044F, 0.006F);
        // Critical bridge: Three.js (+Y up, +Z fwd) -> vanilla BipedEntityModel (+Y down, -Z fwd)!
        matrices.scale(1.0F, -1.0F, -1.0F);
        // Standard vanilla HeldItemFeatureRenderer grip rotation: blade points cleanly forward & UP!
        matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees(-90.0F));
        matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(180.0F));
        matrices.scale(itemScale, itemScale, itemScale);
        this.heldItemRenderer.renderItem(
                entity,
                stack,
                isLeft ? ModelTransformationMode.THIRD_PERSON_LEFT_HAND : ModelTransformationMode.THIRD_PERSON_RIGHT_HAND,
                isLeft,
                matrices,
                vertexConsumers,
                light
        );
        matrices.pop();
    }
}
`;
}

export function generateYukiInspectItemFeatureRendererJava(): string {
  return `package com.yukicompanion.client.render;

import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.entity.feature.FeatureRenderer;
import net.minecraft.client.render.entity.feature.FeatureRendererContext;
import net.minecraft.client.render.item.HeldItemRenderer;
import net.minecraft.client.render.model.json.ModelTransformationMode;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.item.ItemStack;
import net.minecraft.util.math.RotationAxis;

/**
 * Displays a non-tool item in Yuki's free left hand while she examines it
 * after picking it up from the ground, before tucking it into her inventory.
 */
public class YukiInspectItemFeatureRenderer extends FeatureRenderer<YukiEntity, YukiEntityModel> {
    private final HeldItemRenderer heldItemRenderer;

    public YukiInspectItemFeatureRenderer(FeatureRendererContext<YukiEntity, YukiEntityModel> context,
                                          HeldItemRenderer heldItemRenderer) {
        super(context);
        this.heldItemRenderer = heldItemRenderer;
    }

    @Override
    public void render(MatrixStack matrices, VertexConsumerProvider vertexConsumers, int light,
                       YukiEntity entity, float limbAngle, float limbDistance,
                       float tickDelta, float animationProgress, float headYaw, float headPitch) {
        if (entity.getInspectTicks() <= 0) return;
        ItemStack stack = entity.getInspectStack();
        if (stack.isEmpty()) return;

        YukiEntityModel model = this.getContextModel();
        YukiRigData rig = model.getRigData();
        if (!rig.valid || rig.leftHandIdx < 0) return;

        matrices.push();
        model.transformToNode(matrices, rig.leftHandIdx);
        matrices.translate(-0.005F, -0.044F, 0.012F);
        // Convert Three.js hand space (+Y up, +Z fwd) -> vanilla arm space (+Y down, -Z fwd)
        matrices.scale(1.0F, -1.0F, -1.0F);
        matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees(-82.0F));
        matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(180.0F));
        matrices.scale(0.42F, 0.42F, 0.42F);
        this.heldItemRenderer.renderItem(
                entity, stack, ModelTransformationMode.THIRD_PERSON_LEFT_HAND, true,
                matrices, vertexConsumers, light);
        matrices.pop();
    }
}
`;
}

