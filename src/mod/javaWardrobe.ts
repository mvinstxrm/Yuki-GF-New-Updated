/**
 * Fabric 1.20.1 generators for:
 *   - ModBlocks (2-block-tall WardrobeBlock)
 *   - WardrobeBlock (DoubleBlockHalf.LOWER/UPPER, facing, right-click opens WardrobeScreen)
 *   - WardrobeScreenHandler (companion sync + outfit slot button packets)
 *   - WardrobeScreen (left full-body live entity render w/ auto-hide outer clothes for underwear tabs,
 *     top-right category tabs, bottom-right visual color/silhouette preview grid)
 *   - SaraEntity (Sarah / Сара — Yuki's sister with her own personality & preferences)
 *   - SaraEntityRenderer (renders sara_rig.bin + sara_face_*.png)
 */

export function generateModBlocksJava(): string {
  return `package com.yukicompanion.registry;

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
`;
}

export function generateWardrobeBlockJava(): string {
  return `package com.yukicompanion.block;

import com.yukicompanion.entity.YukiEntity;
import com.yukicompanion.screen.WardrobeScreenHandler;
import net.fabricmc.fabric.api.screenhandler.v1.ExtendedScreenHandlerFactory;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.Blocks;
import net.minecraft.block.HorizontalFacingBlock;
import net.minecraft.block.ShapeContext;
import net.minecraft.block.enums.DoubleBlockHalf;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.item.ItemPlacementContext;
import net.minecraft.item.ItemStack;
import net.minecraft.network.PacketByteBuf;
import net.minecraft.screen.ScreenHandler;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.state.StateManager;
import net.minecraft.state.property.EnumProperty;
import net.minecraft.state.property.Properties;
import net.minecraft.text.Text;
import net.minecraft.util.ActionResult;
import net.minecraft.util.Hand;
import net.minecraft.util.hit.BlockHitResult;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Box;
import net.minecraft.util.math.Direction;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.world.BlockView;
import net.minecraft.world.World;
import net.minecraft.world.WorldAccess;
import net.minecraft.world.WorldView;
import org.jetbrains.annotations.Nullable;

import java.util.Comparator;
import java.util.List;

/**
 * 2-block-tall interactive Wardrobe block (DoubleBlockHalf.LOWER / UPPER).
 * Right-clicking either half opens the full-body Wardrobe GUI where players
 * customize outfits & underwear for both Yuki and Sarah (Сара).
 */
public class WardrobeBlock extends HorizontalFacingBlock {
    public static final EnumProperty<DoubleBlockHalf> HALF = Properties.DOUBLE_BLOCK_HALF;

    private static final VoxelShape SHAPE_NORTH = Block.createCuboidShape(0.5, 0.0, 2.0, 15.5, 16.0, 15.0);
    private static final VoxelShape SHAPE_SOUTH = Block.createCuboidShape(0.5, 0.0, 1.0, 15.5, 16.0, 14.0);
    private static final VoxelShape SHAPE_WEST = Block.createCuboidShape(2.0, 0.0, 0.5, 15.0, 16.0, 15.5);
    private static final VoxelShape SHAPE_EAST = Block.createCuboidShape(1.0, 0.0, 0.5, 14.0, 16.0, 15.5);

    public WardrobeBlock(Settings settings) {
        super(settings);
        this.setDefaultState(this.stateManager.getDefaultState()
                .with(FACING, Direction.NORTH)
                .with(HALF, DoubleBlockHalf.LOWER));
    }

    @Override
    protected void appendProperties(StateManager.Builder<Block, BlockState> builder) {
        builder.add(FACING, HALF);
    }

    @Override
    public VoxelShape getOutlineShape(BlockState state, BlockView world, BlockPos pos, ShapeContext context) {
        return switch (state.get(FACING)) {
            case SOUTH -> SHAPE_SOUTH;
            case WEST -> SHAPE_WEST;
            case EAST -> SHAPE_EAST;
            default -> SHAPE_NORTH;
        };
    }

    @Nullable
    @Override
    public BlockState getPlacementState(ItemPlacementContext ctx) {
        BlockPos pos = ctx.getBlockPos();
        World world = ctx.getWorld();
        if (pos.getY() < world.getTopY() - 1 && world.getBlockState(pos.up()).canReplace(ctx)) {
            return this.getDefaultState()
                    .with(FACING, ctx.getHorizontalPlayerFacing().getOpposite())
                    .with(HALF, DoubleBlockHalf.LOWER);
        }
        return null;
    }

    @Override
    public void onPlaced(World world, BlockPos pos, BlockState state, @Nullable LivingEntity placer, ItemStack itemStack) {
        if (!world.isClient) {
            world.setBlockState(pos.up(), state.with(HALF, DoubleBlockHalf.UPPER), Block.NOTIFY_ALL);
        }
    }

    @Override
    public BlockState getStateForNeighborUpdate(BlockState state, Direction direction, BlockState neighborState,
                                                WorldAccess world, BlockPos pos, BlockPos neighborPos) {
        DoubleBlockHalf half = state.get(HALF);
        if (direction.getAxis() == Direction.Axis.Y && (half == DoubleBlockHalf.LOWER) == (direction == Direction.UP)) {
            if (neighborState.isOf(this) && neighborState.get(HALF) != half) {
                return state.with(FACING, neighborState.get(FACING));
            }
            return Blocks.AIR.getDefaultState();
        }
        return super.getStateForNeighborUpdate(state, direction, neighborState, world, pos, neighborPos);
    }

    @Override
    public boolean canPlaceAt(BlockState state, WorldView world, BlockPos pos) {
        if (state.get(HALF) == DoubleBlockHalf.UPPER) {
            BlockState below = world.getBlockState(pos.down());
            return below.isOf(this) && below.get(HALF) == DoubleBlockHalf.LOWER;
        }
        return super.canPlaceAt(state, world, pos);
    }

    @Override
    public void onBreak(World world, BlockPos pos, BlockState state, PlayerEntity player) {
        if (!world.isClient) {
            DoubleBlockHalf half = state.get(HALF);
            BlockPos other = half == DoubleBlockHalf.LOWER ? pos.up() : pos.down();
            BlockState otherState = world.getBlockState(other);
            if (otherState.isOf(this) && otherState.get(HALF) != half) {
                world.setBlockState(other, Blocks.AIR.getDefaultState(), Block.NOTIFY_ALL | Block.SKIP_DROPS);
                world.syncWorldEvent(player, 2001, other, Block.getRawIdFromState(otherState));
            }
        }
        super.onBreak(world, pos, state, player);
    }

    @Override
    public ActionResult onUse(BlockState state, World world, BlockPos pos, PlayerEntity player,
                              Hand hand, BlockHitResult hit) {
        if (world.isClient) return ActionResult.SUCCESS;

        Box search = new Box(pos).expand(24.0);
        List<YukiEntity> companions = world.getEntitiesByClass(YukiEntity.class, search, LivingEntity::isAlive);
        companions.sort(Comparator.comparingDouble(e -> e.squaredDistanceTo(pos.getX() + 0.5, pos.getY() + 0.5, pos.getZ() + 0.5)));

        int[] ids = {-1, -1, -1, -1}; // 0=Yuki, 1=Sarah, 2=Hana, 3=Luna
        boolean any = false;
        for (YukiEntity e : companions) {
            int v = Math.max(0, Math.min(3, e.getVariantId()));
            if (ids[v] < 0) {
                ids[v] = e.getId();
                any = true;
            }
        }

        if (!any) {
            player.sendMessage(Text.literal("Рядом нет ни одной компаньонки — позови их ближе к шкафчику!"), true);
            return ActionResult.CONSUME;
        }

        final int[] fIds = ids;
        player.openHandledScreen(new ExtendedScreenHandlerFactory() {
            @Override
            public void writeScreenOpeningData(ServerPlayerEntity serverPlayer, PacketByteBuf buf) {
                for (int i = 0; i < 4; i++) {
                    buf.writeInt(fIds[i]);
                }
            }

            @Override
            public Text getDisplayName() {
                return Text.literal("Шкафчик");
            }

            @Override
            public ScreenHandler createMenu(int syncId, PlayerInventory inv, PlayerEntity p) {
                YukiEntity[] arr = new YukiEntity[4];
                for (int i = 0; i < 4; i++) {
                    arr[i] = fIds[i] >= 0 && world.getEntityById(fIds[i]) instanceof YukiEntity ye ? ye : null;
                }
                return new WardrobeScreenHandler(syncId, inv, arr[0], arr[1], arr[2], arr[3]);
            }
        });
        return ActionResult.CONSUME;
    }
}
`;
}

export function generateWardrobeScreenHandlerJava(): string {
  return `package com.yukicompanion.screen;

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
`;
}

export function generateWardrobeScreenJava(): string {
  return `package com.yukicompanion.client.screen;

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
`;
}

export function generateSaraEntityJava(): string {
  return `package com.yukicompanion.entity;

import net.minecraft.entity.EntityType;
import net.minecraft.entity.passive.TameableEntity;
import net.minecraft.item.Item;
import net.minecraft.item.Items;
import net.minecraft.world.World;

/**
 * Sarah (Сара) — Yuki's warm, dreamy, playful sister.
 * Shares Yuki's articulated sculpted companion framework & wardrobe,
 * while featuring her own rig (sara_rig.bin), sky-blue eyes, distinct
 * favorite gifts (sweets, berries, blue flowers, crystals), and dialogue.
 */
public class SaraEntity extends YukiEntity {
    public SaraEntity(EntityType<? extends TameableEntity> entityType, World world) {
        super(entityType, world);
    }

    @Override
    public int getVariantId() {
        return 1;
    }

    @Override
    public String getCompanionName() {
        return "Сара";
    }

    @Override
    public String getCompanionGenitive() {
        return "Сары";
    }

    @Override
    protected boolean isFavoriteGift(Item item) {
        return item == Items.CAKE
                || item == Items.COOKIE
                || item == Items.SWEET_BERRIES
                || item == Items.GLOW_BERRIES
                || item == Items.HONEY_BOTTLE
                || item == Items.COOKED_SALMON
                || item == Items.BLUE_ORCHID
                || item == Items.CORNFLOWER
                || item == Items.LILY_OF_THE_VALLEY
                || item == Items.AMETHYST_SHARD
                || item == Items.LAPIS_LAZULI
                || item == Items.PRISMARINE_CRYSTALS;
    }

    @Override
    protected boolean isDislikedGift(Item item) {
        return item == Items.ROTTEN_FLESH
                || item == Items.SPIDER_EYE
                || item == Items.POISONOUS_POTATO
                || item == Items.DIRT
                || item == Items.COBBLESTONE
                || item == Items.MAGMA_BLOCK;
    }

    @Override
    protected String getTopicReply(int topicId, int tier) {
        return switch (topicId) {
            case 0 -> tier >= 4
                    ? "Мне так нравится смотреть на дождь и звёздное небо, когда ты рядом~"
                    : "Люблю свежий ветер и голубое небо! А ты?";
            case 1 -> tier >= 3
                    ? "Синие орхидеи и васильки напоминают мне о наших прогулках у воды."
                    : "Васильки и ландыши такие нежные — мои любимые цветы!";
            case 2 -> tier >= 5
                    ? "Хочу обойти с тобой каждый океан и найти самые красивые кристаллы аметиста!"
                    : "Давай поищем ягоды или заглянем в пещеру за аметистами!";
            case 3 -> tier >= 4
                    ? "Хи-хи, ты всегда знаешь, как заставить меня покраснеть... спасибо!"
                    : "Ой, правда? Ты такой милый, мне очень приятно~";
            case 4 -> tier >= 5
                    ? "Мечтаю о домике у берега с большим шкафчиком для красивых нарядов и видом на рассвет."
                    : "Я мечтаю собрать целую коллекцию сияющих кристаллов и нарядов!";
            default -> tier >= 6
                    ? "С тобой мне так тепло и спокойно... я правда очень люблю тебя!"
                    : "Мне здорово быть рядом с тобой, ты мой самый дорогой друг!";
        };
    }
}
`;
}

export function generateSaraEntityRendererJava(): string {
  return `package com.yukicompanion.client.render;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.entity.EntityRendererFactory;
import net.minecraft.client.render.entity.MobEntityRenderer;
import net.minecraft.util.Identifier;

public class SaraEntityRenderer extends MobEntityRenderer<YukiEntity, YukiEntityModel> {
    private static final Identifier WHITE_TEX =
            new Identifier(YukiCompanionMod.MOD_ID, "textures/entity/yuki_white.png");

    public SaraEntityRenderer(EntityRendererFactory.Context context) {
        super(context, new YukiEntityModel(YukiRigData.loadSara(), 1), 0.36F);
        this.addFeature(new YukiFaceFeatureRenderer(this));
        this.addFeature(new YukiArmorFeatureRenderer(this));
        this.addFeature(new YukiHeldItemFeatureRenderer(this, context.getHeldItemRenderer()));
        this.addFeature(new YukiInspectItemFeatureRenderer(this, context.getHeldItemRenderer()));
        this.addFeature(new YukiSleepZFeatureRenderer(this));
    }

    @Override
    public Identifier getTexture(YukiEntity entity) {
        return WHITE_TEX;
    }
}
`;
}

export function generateHanaEntityJava(): string {
  return `package com.yukicompanion.entity;

import net.minecraft.entity.EntityType;
import net.minecraft.entity.passive.TameableEntity;
import net.minecraft.item.Item;
import net.minecraft.item.Items;
import net.minecraft.world.World;

/**
 * Hana (Хана) — petite (1.58m), sunny, playful sister with sakura hair & twin ribbons.
 * Loves cherry blossoms, pink flowers, sweet fruits, pies & warm bakery treats.
 */
public class HanaEntity extends YukiEntity {
    public HanaEntity(EntityType<? extends TameableEntity> entityType, World world) {
        super(entityType, world);
    }

    @Override
    public int getVariantId() {
        return 2;
    }

    @Override
    public String getCompanionName() {
        return "Хана";
    }

    @Override
    public String getCompanionGenitive() {
        return "Ханы";
    }

    @Override
    protected boolean isFavoriteGift(Item item) {
        return item == Items.CHERRY_SAPLING
                || item == Items.PINK_TULIP
                || item == Items.PEONY
                || item == Items.MELON_SLICE
                || item == Items.PUMPKIN_PIE
                || item == Items.CARROT
                || item == Items.BREAD
                || item == Items.EMERALD
                || item == Items.GLOW_BERRIES
                || item == Items.COOKIE;
    }

    @Override
    protected boolean isDislikedGift(Item item) {
        return item == Items.ROTTEN_FLESH
                || item == Items.SPIDER_EYE
                || item == Items.POISONOUS_POTATO
                || item == Items.WITHER_ROSE
                || item == Items.CHARCOAL
                || item == Items.COAL;
    }

    @Override
    protected String getTopicReply(int topicId, int tier) {
        return switch (topicId) {
            case 0 -> tier >= 4
                    ? "Яркое солнце, цветущая сакура и ты рядом — лучший день на свете!"
                    : "Ух ты, сегодня так светло! Хочется гулять и смеяться!";
            case 1 -> tier >= 3
                    ? "Розовые тюльпаны и пионы такие пушистые, прямо как лепестки сакуры~"
                    : "Обожаю собирать лепестки и светящиеся ягоды в саду!";
            case 2 -> tier >= 5
                    ? "Пойдём вместе искать вишнёвую рощу, я уже припасла корзинку для пикника!"
                    : "Давай прогуляемся за тыквенным пирогом или ягодами!";
            case 3 -> tier >= 4
                    ? "Ой-ой, хватит меня смущать, я же сейчас стану краснее пиона!"
                    : "Хи-хи! Ты такой добрый, спасибочки!";
            case 4 -> tier >= 5
                    ? "Мечтаю о маленькой пекарне с огромным садом сакуры, чтобы кормить тебя каждый день!"
                    : "Хочу посадить целую аллею вишнёвых деревьев возле нашего дома!";
            default -> tier >= 6
                    ? "С тобой даже самый тихий вечер становится праздником! Люблю тебя!"
                    : "Мне с тобой никогда не скучно, ты самый тёплый человек!";
        };
    }
}
`;
}

export function generateHanaEntityRendererJava(): string {
  return `package com.yukicompanion.client.render;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.entity.EntityRendererFactory;
import net.minecraft.client.render.entity.MobEntityRenderer;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.util.Identifier;

public class HanaEntityRenderer extends MobEntityRenderer<YukiEntity, YukiEntityModel> {
    private static final Identifier WHITE_TEX =
            new Identifier(YukiCompanionMod.MOD_ID, "textures/entity/yuki_white.png");

    public HanaEntityRenderer(EntityRendererFactory.Context context) {
        super(context, new YukiEntityModel(YukiRigData.loadHana(), 2), 0.34F);
        this.addFeature(new YukiFaceFeatureRenderer(this));
        this.addFeature(new YukiArmorFeatureRenderer(this));
        this.addFeature(new YukiHeldItemFeatureRenderer(this, context.getHeldItemRenderer()));
        this.addFeature(new YukiInspectItemFeatureRenderer(this, context.getHeldItemRenderer()));
        this.addFeature(new YukiSleepZFeatureRenderer(this));
    }

    @Override
    protected void scale(YukiEntity entity, MatrixStack matrices, float amount) {
        matrices.scale(0.929F, 0.929F, 0.929F); // Petite 1.58m silhouette flush on ground!
    }

    @Override
    public Identifier getTexture(YukiEntity entity) {
        return WHITE_TEX;
    }
}
`;
}

export function generateLunaEntityJava(): string {
  return `package com.yukicompanion.entity;

import net.minecraft.entity.EntityType;
import net.minecraft.entity.passive.TameableEntity;
import net.minecraft.item.Item;
import net.minecraft.item.Items;
import net.minecraft.world.World;

/**
 * Luna (Луна) — tall (1.79m), calm, protective twilight sister with indigo-violet hair
 * and a silver crescent hairpin. Loves amethysts, night treasures, alliums & pearls.
 */
public class LunaEntity extends YukiEntity {
    public LunaEntity(EntityType<? extends TameableEntity> entityType, World world) {
        super(entityType, world);
    }

    @Override
    public int getVariantId() {
        return 3;
    }

    @Override
    public String getCompanionName() {
        return "Луна";
    }

    @Override
    public String getCompanionGenitive() {
        return "Луны";
    }

    @Override
    protected boolean isFavoriteGift(Item item) {
        return item == Items.ALLIUM
                || item == Items.POPPY
                || item == Items.CHORUS_FRUIT
                || item == Items.GOLDEN_CARROT
                || item == Items.GLOW_INK_SAC
                || item == Items.AMETHYST_SHARD
                || item == Items.ENDER_PEARL
                || item == Items.DIAMOND
                || item == Items.OBSIDIAN
                || item == Items.CRYING_OBSIDIAN;
    }

    @Override
    protected boolean isDislikedGift(Item item) {
        return item == Items.ROTTEN_FLESH
                || item == Items.SPIDER_EYE
                || item == Items.POISONOUS_POTATO
                || item == Items.DIRT
                || item == Items.GRAVEL
                || item == Items.SAND;
    }

    @Override
    protected String getTopicReply(int topicId, int tier) {
        return switch (topicId) {
            case 0 -> tier >= 4
                    ? "Ночная тишина успокаивает... особенно когда я знаю, что могу защитить тебя."
                    : "Сумерки и лунный свет — лучшее время для прогулки.";
            case 1 -> tier >= 3
                    ? "Аллиум и аметист хранят отголоски заката. Спасибо, что помнишь о них."
                    : "Мне по душе глубокие фиолетовые оттенки и тихие цветы.";
            case 2 -> tier >= 5
                    ? "Держись позади меня в тёмных пещерах. Я не позволю ничему тебя тронуть."
                    : "Если соберёшься за кристаллами или обсидианом — зови меня.";
            case 3 -> tier >= 4
                    ? "...Не смотри на меня так. Даже у ночного неба бывают слабые минуты."
                    : "Благодарю. Твои слова звучат теплее, чем лунный свет.";
            case 4 -> tier >= 5
                    ? "Я хочу стоять рядом с тобой под каждым звёздным небом, сколько бы ночей ни прошло."
                    : "Мне довольно тихого дома, верного клинка и твоего спокойного сна.";
            default -> tier >= 6
                    ? "Ты — мой свет в любой темноте. Я всегда буду беречь тебя."
                    : "Пока я рядом, тебе нечего бояться. Можешь положиться на меня.";
        };
    }
}
`;
}

export function generateLunaEntityRendererJava(): string {
  return `package com.yukicompanion.client.render;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.entity.EntityRendererFactory;
import net.minecraft.client.render.entity.MobEntityRenderer;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.util.Identifier;

public class LunaEntityRenderer extends MobEntityRenderer<YukiEntity, YukiEntityModel> {
    private static final Identifier WHITE_TEX =
            new Identifier(YukiCompanionMod.MOD_ID, "textures/entity/yuki_white.png");

    public LunaEntityRenderer(EntityRendererFactory.Context context) {
        super(context, new YukiEntityModel(YukiRigData.loadLuna(), 3), 0.38F);
        this.addFeature(new YukiFaceFeatureRenderer(this));
        this.addFeature(new YukiArmorFeatureRenderer(this));
        this.addFeature(new YukiHeldItemFeatureRenderer(this, context.getHeldItemRenderer()));
        this.addFeature(new YukiInspectItemFeatureRenderer(this, context.getHeldItemRenderer()));
        this.addFeature(new YukiSleepZFeatureRenderer(this));
    }

    @Override
    protected void scale(YukiEntity entity, MatrixStack matrices, float amount) {
        matrices.scale(1.053F, 1.053F, 1.053F); // Tall 1.79m graceful silhouette flush on ground!
    }

    @Override
    public Identifier getTexture(YukiEntity entity) {
        return WHITE_TEX;
    }
}
`;
}

export function generateHomeHammerItemJava(): string {
  return `package com.yukicompanion.item;

import com.yukicompanion.entity.YukiEntity;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.DoorBlock;
import net.minecraft.block.FenceBlock;
import net.minecraft.block.FenceGateBlock;
import net.minecraft.block.PaneBlock;
import net.minecraft.block.TrapdoorBlock;
import net.minecraft.block.WallBlock;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.ItemUsageContext;
import net.minecraft.particle.ParticleTypes;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.ActionResult;
import net.minecraft.util.Hand;
import net.minecraft.util.TypedActionResult;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.world.World;

import java.util.ArrayDeque;
import java.util.HashSet;
import java.util.List;
import java.util.Queue;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Home Hammer: right-click inside the center of a house to automatically measure
 * exact enclosed interior dimensions via bounded BFS flood-fill (walls, doors,
 * trapdoors, panes, fences & roof required). Saves exact bounds on companions and
 * renders a particle outline matching the detected room box.
 */
public class HomeHammerItem extends Item {
    private static final int MAX_HORIZ_RADIUS = 20;
    private static final int MAX_CEILING_HEIGHT = 14;
    private static final int MAX_FLOOR_DROP = 6;
    private static final int MAX_COLUMNS = 1200;

    public HomeHammerItem(Settings settings) {
        super(settings);
    }

    @Override
    public ActionResult useOnBlock(ItemUsageContext ctx) {
        World world = ctx.getWorld();
        PlayerEntity player = ctx.getPlayer();
        if (world.isClient || player == null) return ActionResult.SUCCESS;

        BlockPos start = ctx.getBlockPos().offset(ctx.getSide());
        if (isBoundary(world, start)) {
            start = ctx.getBlockPos().up();
        }
        if (isBoundary(world, start)) {
            start = player.getBlockPos();
        }
        detectAndAssignHome((ServerWorld) world, player, start);
        return ActionResult.SUCCESS;
    }

    @Override
    public TypedActionResult<ItemStack> use(World world, PlayerEntity user, Hand hand) {
        ItemStack stack = user.getStackInHand(hand);
        if (!world.isClient) {
            detectAndAssignHome((ServerWorld) world, user, user.getBlockPos());
        }
        return TypedActionResult.success(stack, world.isClient);
    }

    private static boolean isBoundary(World world, BlockPos pos) {
        BlockState state = world.getBlockState(pos);
        if (state.isAir()) return false;
        Block b = state.getBlock();
        if (b instanceof DoorBlock || b instanceof TrapdoorBlock || b instanceof FenceGateBlock
                || b instanceof PaneBlock || b instanceof FenceBlock || b instanceof WallBlock) {
            return true;
        }
        return Block.isShapeFullCube(state.getCollisionShape(world, pos));
    }

    private static int findFloorY(World world, int x, int startY, int z) {
        for (int dy = 0; dy <= MAX_FLOOR_DROP; dy++) {
            BlockPos check = new BlockPos(x, startY - dy, z);
            BlockState below = world.getBlockState(check.down());
            if (!isBoundary(world, check) && !below.isAir()
                    && !below.getCollisionShape(world, check.down()).isEmpty()) {
                return check.getY();
            }
        }
        return Integer.MIN_VALUE;
    }

    private static int findCeilingY(World world, int x, int startY, int z) {
        for (int dy = 1; dy <= MAX_CEILING_HEIGHT; dy++) {
            BlockPos check = new BlockPos(x, startY + dy, z);
            BlockState state = world.getBlockState(check);
            if (!state.isAir() && (isBoundary(world, check)
                    || !state.getCollisionShape(world, check).isEmpty())) {
                return check.getY() - 1;
            }
        }
        return Integer.MIN_VALUE;
    }

    private void detectAndAssignHome(ServerWorld world, PlayerEntity player, BlockPos clickAir) {
        int floorY = findFloorY(world, clickAir.getX(), clickAir.getY(), clickAir.getZ());
        if (floorY == Integer.MIN_VALUE) {
            player.sendMessage(Text.literal("§cПол не найден под этой точкой. Встаньте внутри дома."), true);
            return;
        }

        int originX = clickAir.getX();
        int originZ = clickAir.getZ();
        int minX = originX, maxX = originX;
        int minZ = originZ, maxZ = originZ;
        int minY = floorY, maxY = floorY;

        Queue<Long> queue = new ArrayDeque<>();
        Set<Long> visited = new HashSet<>();
        long startKey = packXZ(originX, originZ);
        queue.add(startKey);
        visited.add(startKey);

        String failReason = null;
        while (!queue.isEmpty()) {
            long key = queue.poll();
            int x = unpackX(key);
            int z = unpackZ(key);

            if (Math.abs(x - originX) >= MAX_HORIZ_RADIUS || Math.abs(z - originZ) >= MAX_HORIZ_RADIUS) {
                failReason = "стена слишком далеко (> " + MAX_HORIZ_RADIUS + " бл.) — дом не замкнут";
                break;
            }
            if (visited.size() > MAX_COLUMNS) {
                failReason = "помещение слишком большое или есть открытый проём";
                break;
            }

            // Verify there is a real roof above this interior column
            int ceilY = findCeilingY(world, x, floorY, z);
            if (ceilY == Integer.MIN_VALUE) {
                failReason = "не найдена крыша над точкой (" + x + ", " + z + ")";
                break;
            }

            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (z < minZ) minZ = z;
            if (z > maxZ) maxZ = z;
            if (ceilY > maxY) maxY = ceilY;

            // Expand to 4 horizontal neighbors at interior height (floorY or floorY+1)
            for (Direction dir : Direction.Type.HORIZONTAL) {
                int nx = x + dir.getOffsetX();
                int nz = z + dir.getOffsetZ();
                long nKey = packXZ(nx, nz);
                if (visited.contains(nKey)) continue;
                boolean blocked = isBoundary(world, new BlockPos(nx, floorY, nz))
                        || isBoundary(world, new BlockPos(nx, floorY + 1, nz));
                if (!blocked) {
                    visited.add(nKey);
                    queue.add(nKey);
                }
            }
        }

        if (failReason != null) {
            player.sendMessage(Text.literal("§cДом не задан: " + failReason + "."), false);
            world.playSound(null, clickAir, SoundEvents.BLOCK_NOTE_BLOCK_BASS.value(), SoundCategory.PLAYERS, 0.7F, 0.65F);
            return;
        }

        int sx = maxX - minX + 1;
        int sz = maxZ - minZ + 1;
        int sy = Math.max(2, maxY - minY + 1);

        // Assign to all nearby / owned companions within 36 blocks
        List<YukiEntity> companions = world.getEntitiesByClass(
                YukiEntity.class,
                player.getBoundingBox().expand(36.0D, 16.0D, 36.0D),
                e -> e.isAlive() && (!e.isTamed() || e.isOwner(player))
        );
        if (companions.isEmpty()) {
            player.sendMessage(Text.literal("§eКомната определена: " + sx + "×" + sz + "×" + sy + " бл., но рядом нет девушек."), false);
        } else {
            for (YukiEntity yuki : companions) {
                yuki.setHomeBounds(minX, minY, minZ, maxX, minY + sy - 1, maxZ);
            }
            String names = companions.stream().map(e -> e.getDisplayName().getString()).collect(Collectors.joining(", "));
            player.sendMessage(Text.literal("§aДом задан: §f" + sx + "×" + sz + "×" + sy + " бл. §7(" + names + ")"), false);
        }

        spawnBoundsParticles(world, minX, minY, minZ, maxX + 1, minY + sy, maxZ + 1);
        world.playSound(null, clickAir, SoundEvents.BLOCK_ANVIL_USE, SoundCategory.PLAYERS, 0.55F, 1.35F);
    }

    private static void spawnBoundsParticles(ServerWorld world, int x0, int y0, int z0, int x1, int y1, int z1) {
        double step = 0.5D;
        for (double x = x0; x <= x1; x += step) {
            world.spawnParticles(ParticleTypes.END_ROD, x, y0 + 0.15, z0, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.END_ROD, x, y0 + 0.15, z1, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.END_ROD, x, y1 - 0.15, z0, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.END_ROD, x, y1 - 0.15, z1, 1, 0, 0, 0, 0);
        }
        for (double z = z0; z <= z1; z += step) {
            world.spawnParticles(ParticleTypes.END_ROD, x0, y0 + 0.15, z, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.END_ROD, x1, y0 + 0.15, z, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.END_ROD, x0, y1 - 0.15, z, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.END_ROD, x1, y1 - 0.15, z, 1, 0, 0, 0, 0);
        }
        for (double y = y0; y <= y1; y += step) {
            world.spawnParticles(ParticleTypes.HAPPY_VILLAGER, x0, y, z0, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.HAPPY_VILLAGER, x1, y, z0, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.HAPPY_VILLAGER, x0, y, z1, 1, 0, 0, 0, 0);
            world.spawnParticles(ParticleTypes.HAPPY_VILLAGER, x1, y, z1, 1, 0, 0, 0, 0);
        }
    }

    private static long packXZ(int x, int z) {
        return (((long) x) << 32) | (z & 0xFFFFFFFFL);
    }

    private static int unpackX(long key) {
        return (int) (key >> 32);
    }

    private static int unpackZ(long key) {
        return (int) key;
    }
}
`;
}


