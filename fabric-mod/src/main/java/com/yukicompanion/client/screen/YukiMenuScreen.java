package com.yukicompanion.client.screen;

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
