package com.yukicompanion.client.screen;

import com.yukicompanion.entity.YukiEntity;
import com.yukicompanion.screen.WardrobeScreenHandler;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.ingame.HandledScreen;
import net.minecraft.client.gui.screen.ingame.InventoryScreen;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.text.Text;

import java.util.ArrayList;
import java.util.List;

/**
 * 2-column Wardrobe UI:
 *   - Left: full-body interactive live 3D companion render (Yuki/Sarah switcher + auto-hide
 *     shirt/skirt when viewing Лифчик or Трусики tab so underwear is fully visible!)
 *   - Right top: category tabs (Образы, Верх, Лифчик, Юбка, Трусики, Чулки, Обувь, Аксессуары)
 *   - Right bottom: option cards with live color & silhouette previews.
 */
public class WardrobeScreen extends HandledScreen<WardrobeScreenHandler> {
    private static final int COL_BG_OUTER = 0xF0141824;
    private static final int COL_BG_PANEL = 0xFF1A2030;
    private static final int COL_BG_CARD = 0xFF20273B;
    private static final int COL_BG_CARD_SEL = 0xFF2B385C;
    private static final int COL_BORDER = 0xFF3E4868;
    private static final int COL_ACCENT = 0xFF9BB6FF;
    private static final int COL_TEXT = 0xFFF2F5FC;
    private static final int COL_TEXT_DIM = 0xFF9BA6C4;

    private static final String[] TAB_NAMES = {
            "Образы", "Верх", "Лифчик", "Юбка", "Трусики", "Чулки", "Обувь", "Акс."
    };

    private static final class RectBtn {
        final int x, y, w, h, id;
        RectBtn(int x, int y, int w, int h, int id) {
            this.x = x; this.y = y; this.w = w; this.h = h; this.id = id;
        }
        boolean hit(double mx, double my) {
            return mx >= x && mx <= x + w && my >= y && my <= y + h;
        }
    }

    private final List<RectBtn> buttons = new ArrayList<>();
    private boolean peekUnderwear = true;

    public WardrobeScreen(WardrobeScreenHandler handler, PlayerInventory inventory, Text title) {
        super(handler, inventory, title);
        this.backgroundWidth = 372;
        this.backgroundHeight = 236;
    }

    @Override
    protected void init() {
        super.init();
        this.titleX = 12;
        this.titleY = 8;
        this.playerInventoryTitleX = -1000;
        this.playerInventoryTitleY = -1000;
    }

    @Override
    public void render(DrawContext context, int mouseX, int mouseY, float delta) {
        this.renderBackground(context);
        super.render(context, mouseX, mouseY, delta);
        this.drawMouseoverTooltip(context, mouseX, mouseY);
    }

    @Override
    protected void drawForeground(DrawContext context, int mouseX, int mouseY) {
        // Drawn crisply inside drawBackground
    }

    private void clickServer(int btnId) {
        if (this.client != null && this.client.interactionManager != null) {
            this.client.interactionManager.clickButton(this.handler.syncId, btnId);
        }
    }

    private void drawBox(DrawContext ctx, int x, int y, int w, int h, int fill, int border) {
        ctx.fill(x, y, x + w, y + h, fill);
        ctx.drawBorder(x, y, w, h, border);
    }

    @Override
    protected void drawBackground(DrawContext ctx, float delta, int mx, int my) {
        buttons.clear();
        int ox = this.x;
        int oy = this.y;
        int w = this.backgroundWidth;
        int h = this.backgroundHeight;

        drawBox(ctx, ox, oy, w, h, COL_BG_OUTER, COL_BORDER);

        YukiEntity active = handler.getActiveCompanion();
        String title = "Шкафчик" + (active != null ? " · " + active.getCompanionName() : "");
        ctx.drawText(this.textRenderer, title, ox + 10, oy + 8, COL_TEXT, false);

        // Character switch buttons for all nearby companions (Юки | Сара | Хана | Луна)
        String[] charNames = {"Юки", "Сара", "Хана", "Луна"};
        int cbx = ox + 148;
        for (int i = 0; i < 4; i++) {
            if (handler.getCompanion(i) == null) continue;
            boolean sel = handler.getActiveChar() == i;
            int by = oy + 5;
            int accent = i == 2 ? 0xFFF7B2BE : i == 3 ? 0xFFB9A0F0 : COL_ACCENT;
            drawBox(ctx, cbx, by, 42, 15, sel ? accent : COL_BG_CARD, sel ? accent : COL_BORDER);
            ctx.drawCenteredTextWithShadow(this.textRenderer, charNames[i], cbx + 21, by + 4, sel ? 0xFF0E1422 : COL_TEXT);
            buttons.add(new RectBtn(cbx, by, 42, 15, i));
            cbx += 46;
        }

        // LEFT: full-body live 3D preview box
        int leftX = ox + 8, leftY = oy + 26, leftW = 132, leftH = h - 34;
        drawBox(ctx, leftX, leftY, leftW, leftH, 0xFF1E2335, COL_BORDER);

        int tab = handler.getActiveTab();
        if (active != null) {
            boolean prevTop = active.previewHideTop;
            boolean prevSkirt = active.previewHideSkirt;
            active.previewHideTop = peekUnderwear && tab == WardrobeScreenHandler.TAB_BRA;
            active.previewHideSkirt = peekUnderwear && tab == WardrobeScreenHandler.TAB_BRIEFS;
            try {
                InventoryScreen.drawEntity(ctx, leftX + leftW / 2, leftY + leftH - 22, 68,
                        (float) (leftX + leftW / 2 - mx), (float) (leftY + 62 - my), active);
            } finally {
                active.previewHideTop = prevTop;
                active.previewHideSkirt = prevSkirt;
            }
            if (tab == WardrobeScreenHandler.TAB_BRA || tab == WardrobeScreenHandler.TAB_BRIEFS) {
                String hint = peekUnderwear ? (tab == WardrobeScreenHandler.TAB_BRA ? "Верх скрыт" : "Юбка скрыта") : "Скрыть одежду";
                drawBox(ctx, leftX + 6, leftY + 6, 80, 14, 0xC0121622, COL_BORDER);
                ctx.drawText(this.textRenderer, hint, leftX + 10, leftY + 9, COL_ACCENT, false);
                buttons.add(new RectBtn(leftX + 6, leftY + 6, 80, 14, -999));
            }
        }

        // RIGHT TOP: category tabs (2 compact rows of 4)
        int rightX = ox + 148;
        int rightW = w - 156;
        int tabW = (rightW - 9) / 4;
        for (int i = 0; i < 8; i++) {
            int col = i % 4;
            int row = i / 4;
            int tx = rightX + col * (tabW + 3);
            int ty = oy + 26 + row * 19;
            boolean activeTab = (tab == i);
            drawBox(ctx, tx, ty, tabW, 17, activeTab ? COL_ACCENT : COL_BG_PANEL, activeTab ? COL_ACCENT : COL_BORDER);
            ctx.drawCenteredTextWithShadow(this.textRenderer, TAB_NAMES[i], tx + tabW / 2, ty + 5,
                    activeTab ? 0xFF0E1422 : COL_TEXT_DIM);
            buttons.add(new RectBtn(tx, ty, tabW, 17, WardrobeScreenHandler.BTN_TAB_BASE + i));
        }

        // RIGHT BOTTOM: option preview grid
        int gridY = oy + 68;
        int gridH = h - 76;
        drawBox(ctx, rightX, gridY, rightW, gridH, COL_BG_PANEL, COL_BORDER);
        if (active == null) return;

        int variant = active.getVariantId();
        if (tab == WardrobeScreenHandler.TAB_PRESETS) {
            String[] names = YukiEntity.getPresetNames(variant);
            int pCols = names.length > 6 ? 2 : 2;
            int cw = (rightW - 18) / pCols;
            int ch = names.length > 6 ? 34 : 46;
            for (int i = 0; i < names.length; i++) {
                int col = i % pCols;
                int row = i / pCols;
                int cx = rightX + 6 + col * (cw + 6);
                int cy = gridY + 6 + row * (ch + 4);
                boolean hov = mx >= cx && mx <= cx + cw && my >= cy && my <= cy + ch;
                drawBox(ctx, cx, cy, cw, ch, hov ? COL_BG_CARD_SEL : COL_BG_CARD, hov ? COL_ACCENT : COL_BORDER);
                // Color swatch bar showing preset palette
                int[] cols = YukiEntity.getPresetSwatches(variant, i);
                int sw = names.length > 6 ? 12 : 16;
                int sh = names.length > 6 ? 10 : 14;
                for (int k = 0; k < cols.length; k++) {
                    ctx.fill(cx + 6 + k * (sw + 3), cy + 5, cx + 6 + k * (sw + 3) + sw, cy + 5 + sh, 0xFF000000 | cols[k]);
                    ctx.drawBorder(cx + 6 + k * (sw + 3), cy + 5, sw, sh, 0x55FFFFFF);
                }
                ctx.drawText(this.textRenderer, names[i], cx + 6, cy + (names.length > 6 ? 19 : 28), COL_TEXT, false);
                buttons.add(new RectBtn(cx, cy, cw, ch, WardrobeScreenHandler.BTN_PRESET_BASE + i));
            }
        } else {
            int slot = tab - 1; // 0=top,1=bra,2=skirt,3=briefs,4=stockings,5=shoes,6=accessory
            String[] labels = YukiEntity.getSlotOptionLabels(variant, slot);
            int[] primaries = YukiEntity.getSlotOptionPrimaries(variant, slot);
            int[] secondaries = YukiEntity.getSlotOptionSecondaries(variant, slot);
            int curSel = active.getWardrobeSlot(slot);

            boolean compact = labels.length > 8;
            int cols = compact ? 3 : 2;
            int cw = compact ? (rightW - 22) / 3 : (rightW - 18) / 2;
            int ch = compact ? 26 : 36;
            for (int i = 0; i < labels.length; i++) {
                int col = i % cols;
                int row = i / cols;
                int cx = rightX + 6 + col * (cw + 5);
                int cy = gridY + 6 + row * (ch + 3);
                boolean sel = (i == curSel);
                boolean hov = mx >= cx && mx <= cx + cw && my >= cy && my <= cy + ch;
                drawBox(ctx, cx, cy, cw, ch, sel ? COL_BG_CARD_SEL : (hov ? 0xFF252E46 : COL_BG_CARD),
                        sel ? COL_ACCENT : COL_BORDER);
                if (compact) {
                    ctx.fill(cx + 4, cy + 5, cx + 18, cy + 19, 0xFF000000 | primaries[i]);
                    ctx.fill(cx + 4, cy + 15, cx + 18, cy + 19, 0xFF000000 | secondaries[i]);
                    ctx.drawBorder(cx + 4, cy + 5, 14, 14, 0x66FFFFFF);
                    ctx.drawText(this.textRenderer, labels[i], cx + 21, cy + 9, sel ? COL_TEXT : COL_TEXT_DIM, false);
                } else {
                    drawMiniSilhouette(ctx, cx + 6, cy + 6, slot, primaries[i], secondaries[i]);
                    ctx.drawText(this.textRenderer, labels[i], cx + 32, cy + 14, sel ? COL_TEXT : COL_TEXT_DIM, false);
                }
                buttons.add(new RectBtn(cx, cy, cw, ch, WardrobeScreenHandler.BTN_OPT_BASE + slot * 32 + i));
            }
        }
    }

    private void drawMiniSilhouette(DrawContext ctx, int x, int y, int slot, int pri, int sec) {
        int p = 0xFF000000 | pri;
        int s = 0xFF000000 | sec;
        ctx.fill(x, y, x + 22, y + 22, 0xFF131724);
        if (slot == 1) { // Bra
            ctx.fill(x + 5, y + 3, x + 7, y + 10, s);
            ctx.fill(x + 15, y + 3, x + 17, y + 10, s);
            ctx.fill(x + 3, y + 9, x + 10, y + 16, p);
            ctx.fill(x + 12, y + 9, x + 19, y + 16, p);
            ctx.fill(x + 3, y + 15, x + 19, y + 18, s);
        } else if (slot == 3) { // Briefs
            ctx.fill(x + 3, y + 6, x + 19, y + 9, s);
            ctx.fill(x + 3, y + 9, x + 19, y + 13, p);
            ctx.fill(x + 7, y + 13, x + 15, y + 17, p);
            ctx.fill(x + 9, y + 17, x + 13, y + 19, p);
        } else if (slot == 2) { // Skirt
            ctx.fill(x + 5, y + 4, x + 17, y + 7, s);
            ctx.fill(x + 4, y + 7, x + 18, y + 18, p);
            ctx.fill(x + 8, y + 7, x + 9, y + 18, s);
            ctx.fill(x + 13, y + 7, x + 14, y + 18, s);
        } else if (slot == 0) { // Top
            ctx.fill(x + 2, y + 5, x + 20, y + 10, p);
            ctx.fill(x + 5, y + 5, x + 17, y + 19, p);
            ctx.fill(x + 8, y + 5, x + 14, y + 8, s);
        } else if (slot == 4) { // Stockings
            ctx.fill(x + 5, y + 3, x + 9, y + 19, p);
            ctx.fill(x + 13, y + 3, x + 17, y + 19, p);
            ctx.fill(x + 5, y + 3, x + 9, y + 6, s);
            ctx.fill(x + 13, y + 3, x + 17, y + 6, s);
        } else if (slot == 5) { // Shoes
            ctx.fill(x + 3, y + 10, x + 12, y + 16, p);
            ctx.fill(x + 3, y + 14, x + 19, y + 17, p);
            ctx.fill(x + 3, y + 16, x + 19, y + 19, s);
        } else { // Accessory
            ctx.fill(x + 4, y + 6, x + 18, y + 9, p);
            ctx.fill(x + 9, y + 9, x + 13, y + 13, s);
            ctx.fill(x + 5, y + 14, x + 17, y + 19, p);
        }
        ctx.drawBorder(x, y, 22, 22, 0x44FFFFFF);
    }

    @Override
    public boolean mouseClicked(double mouseX, double mouseY, int button) {
        if (button == 0) {
            for (RectBtn btn : buttons) {
                if (btn.hit(mouseX, mouseY)) {
                    if (btn.id == -999) {
                        peekUnderwear = !peekUnderwear;
                        return true;
                    }
                    if (btn.id >= WardrobeScreenHandler.BTN_CHAR_YUKI && btn.id <= WardrobeScreenHandler.BTN_CHAR_LUNA) {
                        handler.setActiveCharClient(btn.id);
                    } else if (btn.id >= WardrobeScreenHandler.BTN_TAB_BASE
                            && btn.id <= WardrobeScreenHandler.BTN_TAB_BASE + 7) {
                        handler.setActiveTabClient(btn.id - WardrobeScreenHandler.BTN_TAB_BASE);
                    }
                    clickServer(btn.id);
                    return true;
                }
            }
        }
        return super.mouseClicked(mouseX, mouseY, button);
    }
}
