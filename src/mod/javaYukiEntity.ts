/**
 * Generator for the upgraded YukiEntity.java (Fabric 1.20.1, Yarn 1.20.1+build.10):
 *  - 18-slot persistent SimpleInventory (dropped cleanly on death)
 *  - Autonomous dropped-item pickup + inspect animation + ToolItem auto-equip
 *  - Right-click opens custom YukiMenuScreen (4 tabs)
 *  - Action modes: Follow / Stay / Sit / Hug
 *  - Gathering AI: Food / Wood / Stone / Ore (fixed quantity or unlimited until full)
 *  - 8-tier relationship system with cooldowns, together-time progression & neglect decay
 */

export function generateYukiEntityJava(): string {
  return `package com.yukicompanion.entity;

import com.yukicompanion.advancement.YukiAdvancements;
import com.yukicompanion.screen.YukiMenuScreenHandler;
import net.fabricmc.fabric.api.screenhandler.v1.ExtendedScreenHandlerFactory;
import net.minecraft.block.BedBlock;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.Blocks;
import net.minecraft.block.CropBlock;
import net.minecraft.block.SweetBerryBushBlock;
import net.minecraft.block.enums.BedPart;
import net.minecraft.entity.EntityType;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.ItemEntity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.ai.goal.AttackWithOwnerGoal;
import net.minecraft.entity.ai.goal.Goal;
import net.minecraft.entity.ai.goal.LookAroundGoal;
import net.minecraft.entity.ai.goal.LookAtEntityGoal;
import net.minecraft.entity.ai.goal.MeleeAttackGoal;
import net.minecraft.entity.ai.goal.RevengeGoal;
import net.minecraft.entity.ai.goal.SitGoal;
import net.minecraft.entity.ai.goal.SwimGoal;
import net.minecraft.entity.ai.goal.TrackOwnerAttackerGoal;
import net.minecraft.entity.ai.goal.WanderAroundGoal;
import net.minecraft.entity.attribute.DefaultAttributeContainer;
import net.minecraft.entity.attribute.EntityAttributes;
import net.minecraft.entity.damage.DamageSource;
import net.minecraft.entity.data.DataTracker;
import net.minecraft.entity.data.TrackedData;
import net.minecraft.entity.data.TrackedDataHandlerRegistry;
import net.minecraft.entity.mob.MobEntity;
import net.minecraft.entity.passive.PassiveEntity;
import net.minecraft.entity.passive.TameableEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.inventory.SimpleInventory;
import net.minecraft.item.AxeItem;
import net.minecraft.item.HoeItem;
import net.minecraft.item.Items;
import net.minecraft.item.ItemStack;
import net.minecraft.item.PickaxeItem;
import net.minecraft.item.ShovelItem;
import net.minecraft.item.SwordItem;
import net.minecraft.item.ToolItem;
import net.minecraft.nbt.NbtCompound;
import net.minecraft.nbt.NbtElement;
import net.minecraft.nbt.NbtList;
import net.minecraft.network.PacketByteBuf;
import net.minecraft.particle.ParticleTypes;
import net.minecraft.registry.tag.BlockTags;
import net.minecraft.registry.tag.ItemTags;
import net.minecraft.screen.ScreenHandler;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.ActionResult;
import net.minecraft.util.Hand;
import net.minecraft.util.hit.BlockHitResult;
import net.minecraft.util.hit.HitResult;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Box;
import net.minecraft.util.math.Direction;
import net.minecraft.util.math.Vec3d;
import net.minecraft.world.EntityView;
import net.minecraft.world.RaycastContext;
import net.minecraft.world.World;
import org.jetbrains.annotations.Nullable;

import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

public class YukiEntity extends TameableEntity implements ExtendedScreenHandlerFactory {
    public static final int EXPR_IDLE = 0;
    public static final int EXPR_HAPPY = 1;
    public static final int EXPR_COMBAT = 2;
    public static final int EXPR_SHY = 3;
    public static final int EXPR_HURT = 4;
    public static final int EXPR_SLEEPY = 5;

    public static final int ACTION_FOLLOW = 0;
    public static final int ACTION_STAY = 1;
    public static final int ACTION_SIT = 2;
    public static final int ACTION_FREE = 3;

    public static final int INTERACT_NONE = 0;
    public static final int INTERACT_HUG = 1;
    public static final int INTERACT_HEADPAT = 2;
    public static final int INTERACT_SPANK = 3;
    public static final int INTERACT_SQUEEZE = 4;
    public static final int INTERACT_THIGH_STROKE = 5;

    public static final int GATHER_NONE = 0;
    public static final int GATHER_FOOD = 1;
    public static final int GATHER_WOOD = 2;
    public static final int GATHER_STONE = 3;
    public static final int GATHER_ORE = 4;

    public static final int BED_NONE = 0;
    public static final int BED_SLEEP = 1;

    public static final int INVENTORY_SIZE = 18;
    public static final int MAX_RELATIONSHIP = 4500;

    private static final int[] TIER_FLOORS = {0, 100, 250, 500, 900, 1500, 2300, 3300, MAX_RELATIONSHIP};
    private static final String[] TIER_NAMES = {
            "Никто",
            "Знакомые",
            "Друзья",
            "Хорошие друзья",
            "Лучшие друзья",
            "Больше чем друзья",
            "Пара",
            "Влюблённая пара"
    };

    private static final TrackedData<Integer> EXPRESSION = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Boolean> STOCKINGS_ON = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.BOOLEAN);
    private static final TrackedData<Boolean> AMBIENT_SITTING = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.BOOLEAN);
    private static final TrackedData<Integer> GREET_TICKS = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> INSPECT_TICKS = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<ItemStack> INSPECT_STACK = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.ITEM_STACK);
    private static final TrackedData<Integer> HUG_TICKS = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> ACTION_MODE = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> GATHER_SEL = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> GATHER_ACTIVE = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> GATHER_TARGET = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> GATHER_COUNT = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> REL_POINTS = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> TOGETHER_MINUTES = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> MOOD = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<String> LAST_REPLY = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.STRING);
    private static final TrackedData<Integer> BED_MODE = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> BED_ANIM_TICKS = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Boolean> SLEEPING_BED = DataTracker.registerData(
            YukiEntity.class, TrackedDataHandlerRegistry.BOOLEAN);
    private static final TrackedData<Integer> CD0 = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> CD1 = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> CD2 = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> CD3 = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> CD4 = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> CD5 = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);

    // Wardrobe slots (0=top, 1=bra, 2=skirt, 3=briefs, 4=stockings, 5=shoes, 6=accessory)
    private static final TrackedData<Integer> OUTFIT_TOP = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> OUTFIT_BRA = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> OUTFIT_SKIRT = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> OUTFIT_BRIEFS = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> OUTFIT_STOCKINGS = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> OUTFIT_SHOES = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> OUTFIT_ACCESSORY = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> TALK_TICKS = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> INTERACT_MODE = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> INTERACT_TICKS = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Optional<UUID>> INTERACT_PLAYER = DataTracker.registerData(YukiEntity.class, TrackedDataHandlerRegistry.OPTIONAL_UUID);

    // Client-side preview flags toggled inside WardrobeScreen when viewing bra/briefs tabs
    public transient boolean previewHideTop = false;
    public transient boolean previewHideSkirt = false;

    private final SimpleInventory yukiInventory = new SimpleInventory(INVENTORY_SIZE);

    private int expressionTimer = 0;
    private int greetCooldown = 0;
    private boolean greetedOnSpawn = false;
    private long lastSeenPlayerTime = -1L;
    private int chatCooldown = 160;
    @Nullable
    private YukiEntity chatPartner = null;
    private boolean hasHome = false;
    private int homeMinX = 0, homeMinY = 0, homeMinZ = 0;
    private int homeMaxX = 0, homeMaxY = 0, homeMaxZ = 0;
    private int blinkTimer = 70;
    private int blinkPhase = 0;
    private int hugPendingTicks = 0;
    private int hugCooldown = 0;
    private int pendingInteractMode = INTERACT_NONE;
    private int pendingInteractTicks = 0;
    @Nullable
    private UUID pendingInteractPlayer = null;
    private int headpatCooldown = 0;
    private int spankCooldown = 0;
    private int squeezeCooldown = 0;
    private int thighStrokeCooldown = 0;
    private boolean spankImpactDone = false;
    private boolean clientWasGathering = false;
    private int togetherSubTicks = 0;
    private int neglectTicks = 0;
    private int dailyTalkCount = 0;
    private int dailyResetTimer = 24000;
    private int pickupCooldown = 0;
    private boolean sleepRequested = false;
    private boolean bedKeepSleeping = false;
    @Nullable
    private BlockPos bedExitPos = null;

    public YukiEntity(EntityType<? extends TameableEntity> entityType, World world) {
        super(entityType, world);
        this.setTamed(false);
    }

    public static DefaultAttributeContainer.Builder createYukiAttributes() {
        return MobEntity.createMobAttributes()
                .add(EntityAttributes.GENERIC_MAX_HEALTH, 40.0D)
                .add(EntityAttributes.GENERIC_MOVEMENT_SPEED, 0.22D)
                .add(EntityAttributes.GENERIC_ATTACK_DAMAGE, 6.0D)
                .add(EntityAttributes.GENERIC_FOLLOW_RANGE, 24.0D)
                .add(EntityAttributes.GENERIC_ARMOR, 2.0D);
    }

    @Override
    protected void initDataTracker() {
        super.initDataTracker();
        this.dataTracker.startTracking(EXPRESSION, EXPR_IDLE);
        this.dataTracker.startTracking(STOCKINGS_ON, true);
        this.dataTracker.startTracking(AMBIENT_SITTING, false);
        this.dataTracker.startTracking(GREET_TICKS, 0);
        this.dataTracker.startTracking(INSPECT_TICKS, 0);
        this.dataTracker.startTracking(INSPECT_STACK, ItemStack.EMPTY);
        this.dataTracker.startTracking(HUG_TICKS, 0);
        this.dataTracker.startTracking(ACTION_MODE, ACTION_FOLLOW);
        this.dataTracker.startTracking(GATHER_SEL, GATHER_WOOD);
        this.dataTracker.startTracking(GATHER_ACTIVE, GATHER_NONE);
        this.dataTracker.startTracking(GATHER_TARGET, 0);
        this.dataTracker.startTracking(GATHER_COUNT, 0);
        this.dataTracker.startTracking(REL_POINTS, 0);
        this.dataTracker.startTracking(TOGETHER_MINUTES, 0);
        this.dataTracker.startTracking(MOOD, 0); // 0=calm, 1=happy, 2=shy, 3=bored, 4=upset
        this.dataTracker.startTracking(LAST_REPLY, "");
        this.dataTracker.startTracking(BED_MODE, BED_NONE);
        this.dataTracker.startTracking(BED_ANIM_TICKS, 0);
        this.dataTracker.startTracking(SLEEPING_BED, false);
        this.dataTracker.startTracking(CD0, 0);
        this.dataTracker.startTracking(CD1, 0);
        this.dataTracker.startTracking(CD2, 0);
        this.dataTracker.startTracking(CD3, 0);
        this.dataTracker.startTracking(CD4, 0);
        this.dataTracker.startTracking(CD5, 0);
        this.dataTracker.startTracking(OUTFIT_TOP, 0);
        this.dataTracker.startTracking(OUTFIT_BRA, 0);
        this.dataTracker.startTracking(OUTFIT_SKIRT, 0);
        this.dataTracker.startTracking(OUTFIT_BRIEFS, 0);
        this.dataTracker.startTracking(OUTFIT_STOCKINGS, 0);
        this.dataTracker.startTracking(OUTFIT_SHOES, 0);
        this.dataTracker.startTracking(OUTFIT_ACCESSORY, 0);
        this.dataTracker.startTracking(TALK_TICKS, 0);
        this.dataTracker.startTracking(INTERACT_MODE, INTERACT_NONE);
        this.dataTracker.startTracking(INTERACT_TICKS, 0);
        this.dataTracker.startTracking(INTERACT_PLAYER, Optional.empty());
    }

    @Override
    protected void initGoals() {
        this.goalSelector.add(1, new SwimGoal(this));
        this.goalSelector.add(2, new SitGoal(this));
        this.goalSelector.add(3, new MeleeAttackGoal(this, 1.08D, true));
        this.goalSelector.add(4, new BedSleepGoal(this));
        this.goalSelector.add(5, new GatherResourceGoal(this));
        this.goalSelector.add(6, new PickUpDroppedItemGoal(this));
        this.goalSelector.add(7, new YukiFollowOwnerGoal(this));
        this.goalSelector.add(8, new CompanionChatGoal(this));
        this.goalSelector.add(9, new AdmireFlowerGoal(this));
        this.goalSelector.add(10, new AmbientRestGoal(this));
        this.goalSelector.add(11, new YukiWanderGoal(this));
        this.goalSelector.add(12, new LookAtEntityGoal(this, PlayerEntity.class, 10.0F, 0.08F));
        this.goalSelector.add(13, new LookAtEntityGoal(this, MobEntity.class, 7.0F, 0.04F));
        this.goalSelector.add(14, new LookAroundGoal(this));

        this.targetSelector.add(1, new TrackOwnerAttackerGoal(this));
        this.targetSelector.add(2, new AttackWithOwnerGoal(this));
        this.targetSelector.add(3, new RevengeGoal(this));
    }

    // ------------------------------------------------------------------
    // ExtendedScreenHandlerFactory (opens YukiMenuScreen on right-click)
    // ------------------------------------------------------------------

    @Override
    public void writeScreenOpeningData(ServerPlayerEntity player, PacketByteBuf buf) {
        buf.writeInt(this.getId());
    }

    public int getVariantId() {
        return 0; // 0 = Yuki, 1 = Sarah, 2 = Hana, 3 = Luna
    }

    public boolean isSara() {
        return getVariantId() == 1;
    }

    public String getCompanionName() {
        return "Юки";
    }

    public String getCompanionGenitive() {
        return "Юки";
    }

    protected boolean isFavoriteGift(net.minecraft.item.Item item) {
        return item == Items.POPPY
                || item == Items.WHITE_TULIP
                || item == Items.OXEYE_DAISY
                || item == Items.CAKE
                || item == Items.APPLE
                || item == Items.GOLDEN_APPLE;
    }

    protected boolean isDislikedGift(net.minecraft.item.Item item) {
        return item == Items.ROTTEN_FLESH
                || item == Items.SPIDER_EYE
                || item == Items.POISONOUS_POTATO;
    }

    private static TrackedData<Integer> wardrobeKey(int slot) {
        return switch (slot) {
            case 0 -> OUTFIT_TOP;
            case 1 -> OUTFIT_BRA;
            case 2 -> OUTFIT_SKIRT;
            case 3 -> OUTFIT_BRIEFS;
            case 4 -> OUTFIT_STOCKINGS;
            case 5 -> OUTFIT_SHOES;
            default -> OUTFIT_ACCESSORY;
        };
    }

    public int getWardrobeSlot(int slot) {
        return this.dataTracker.get(wardrobeKey(slot));
    }

    public void setWardrobeSlot(int slot, int idx) {
        int v = getVariantId();
        int max = getSlotOptionLabels(v, slot).length - 1;
        int clamped = Math.max(0, Math.min(max, idx));
        this.dataTracker.set(wardrobeKey(slot), clamped);
        if (slot == 4) {
            this.setStockingsOn(!isSlotOptionHidden(v, 4, clamped));
        }
    }

    public void applyWardrobePreset(int presetIdx) {
        int[][][] presets = getPresetsForVariant(getVariantId());
        int p = Math.max(0, Math.min(presets.length - 1, presetIdx));
        for (int s = 0; s < 7; s++) {
            setWardrobeSlot(s, presets[p][s][0]);
        }
    }

    private static int[][][] getPresetsForVariant(int variant) {
        return switch (variant) {
            case 1 -> SARA_PRESETS;
            case 2 -> HANA_PRESETS;
            case 3 -> LUNA_PRESETS;
            default -> YUKI_PRESETS;
        };
    }

    private static final int[][][] YUKI_PRESETS = {
            {{0},{0},{0},{0},{0},{0},{0}}, // Классика
            {{1},{1},{2},{1},{1},{2},{2}}, // Сакура
            {{2},{3},{4},{3},{3},{1},{1}}, // Лаванда
            {{3},{2},{0},{2},{2},{4},{3}}, // Тёмный
            {{10},{0},{0},{0},{1},{1},{1}}, // Платье
            {{6},{0},{9},{0},{6},{3},{0}}, // Повседневн.
            {{12},{0},{7},{0},{0},{0},{0}}, // Блейзер
            {{14},{1},{10},{1},{1},{5},{2}} // Домашний
    };

    private static final int[][][] SARA_PRESETS = {
            {{0},{0},{0},{0},{0},{0},{0}}, // Классика
            {{2},{2},{0},{2},{3},{3},{4}}, // Звёздная
            {{4},{5},{3},{5},{4},{4},{1}}, // Аметист
            {{10},{3},{0},{3},{1},{1},{2}}, // Платье
            {{6},{0},{9},{0},{5},{1},{0}}, // Повседневн.
            {{12},{2},{7},{2},{0},{0},{0}}, // Блейзер
            {{14},{1},{10},{1},{1},{5},{0}} // Домашний
    };

    private static final int[][][] HANA_PRESETS = {
            {{0},{0},{0},{0},{0},{0},{0}}, // Сакура утро
            {{2},{2},{2},{2},{3},{1},{3}}, // Спелая ягода
            {{3},{4},{5},{4},{0},{2},{1}}, // Медовый пикник
            {{10},{0},{0},{0},{3},{4},{0}}, // Платье
            {{6},{3},{9},{3},{6},{2},{1}}, // Повседневн.
            {{12},{0},{7},{0},{0},{0},{0}}, // Блейзер
            {{14},{0},{10},{0},{3},{5},{0}} // Домашний
    };

    private static final int[][][] LUNA_PRESETS = {
            {{0},{0},{0},{0},{0},{0},{0}}, // Лунные сумерки
            {{1},{1},{1},{1},{4},{1},{2}}, // Чёрный бархат
            {{2},{3},{4},{3},{2},{2},{4}}, // Лунный свет
            {{10},{0},{0},{0},{1},{0},{0}}, // Платье
            {{6},{3},{9},{3},{4},{1},{0}}, // Повседневн.
            {{12},{1},{7},{1},{0},{0},{0}}, // Блейзер
            {{14},{0},{10},{0},{0},{5},{0}} // Домашний
    };

    public static int[] getPresetSwatches(boolean isSara, int idx) {
        return getPresetSwatches(isSara ? 1 : 0, idx);
    }

    public static int[] getPresetSwatches(int variant, int idx) {
        int[][][] presets = getPresetsForVariant(variant);
        int p = Math.max(0, Math.min(presets.length - 1, idx));
        return new int[]{
                getSlotOptionPrimaries(variant, 0)[presets[p][0][0]],
                getSlotOptionPrimaries(variant, 1)[presets[p][1][0]],
                getSlotOptionPrimaries(variant, 2)[presets[p][2][0]],
                getSlotOptionPrimaries(variant, 3)[presets[p][3][0]],
                getSlotOptionPrimaries(variant, 4)[presets[p][4][0]]
        };
    }

    public static String[] getPresetNames(int variant) {
        return switch (variant) {
            case 1 -> new String[]{"Классика", "Звёздная", "Аметист", "Платье", "Повседн.", "Блейзер", "Домашний"};
            case 2 -> new String[]{"Сакура", "Ягода", "Медовый", "Платье", "Повседн.", "Блейзер", "Домашний"};
            case 3 -> new String[]{"Сумерки", "Бархат", "Луна", "Платье", "Повседн.", "Блейзер", "Домашний"};
            default -> new String[]{"Классика", "Сакура", "Лаванда", "Тёмный", "Платье", "Повседн.", "Блейзер", "Домашний"};
        };
    }

    /** 0=none, 1=shirt, 2=sweater, 3=hoodie, 4=crop, 5=cardigan, 6=dress, 7=blazer, 8=tank */
    public static int getTopType(int idx) {
        return switch (idx) {
            case 6 -> 2;
            case 7 -> 3;
            case 8 -> 4;
            case 9 -> 5;
            case 10, 11 -> 6;
            case 12 -> 7;
            case 13 -> 8;
            case 14 -> 0;
            default -> 1;
        };
    }

    /** 0=none, 1=pleated, 2=shorts, 3=pants, 4=long_skirt, 5=wide_pants */
    public static int getBottomType(int idx) {
        return switch (idx) {
            case 6 -> 2;
            case 7 -> 3;
            case 8 -> 4;
            case 9 -> 5;
            case 10 -> 0;
            default -> 1;
        };
    }

    public static boolean isSlotOptionHidden(boolean isSara, int slot, int idx) {
        return isSlotOptionHidden(isSara ? 1 : 0, slot, idx);
    }

    public static boolean isSlotOptionHidden(int variant, int slot, int idx) {
        if (slot == 0) return idx == 14; // Без верха
        if (slot == 2) return idx == 10; // Без низа
        if (slot == 4) return idx == 6; // Без чулок
        if (slot == 5) return idx == 5; // Босиком
        if (slot == 6) return variant == 0 ? (idx == 0) : (idx == 5);
        return false;
    }

    public static String[] getSlotOptionLabels(boolean isSara, int slot) {
        return getSlotOptionLabels(isSara ? 1 : 0, slot);
    }

    public static String[] getSlotOptionLabels(int variant, int slot) {
        if (variant == 1) {
            return switch (slot) {
                case 0 -> new String[]{"Сейлор", "Небесная", "Ночь", "Персик", "Сирень", "Пена", "Свитер", "Худи", "Кроп", "Кардиг.", "Пл.небо", "Пл.ночь", "Блейзер", "Майка", "Нет"};
                case 1 -> new String[]{"Бандо", "Голубое", "Тёмное", "Облако", "Персик", "Аметист", "Спорт"};
                case 2 -> new String[]{"Морская", "Голубая", "Снежная", "Аметист", "Бирюза", "Деним", "Шорты", "Брюки", "Миди", "Палаццо", "Нет"};
                case 3 -> new String[]{"С бант.", "Небесн.", "Звёзды", "Облако", "Персик", "Аметист", "Полоска"};
                case 4 -> new String[]{"Синие", "Белые", "Голубые", "Чёрные", "Сирень", "Молочн.", "Нет"};
                case 5 -> new String[]{"Морские", "Белые", "Голубые", "Серебро", "Аметист", "Босиком"};
                default -> new String[]{"Ленты", "Аметист", "Жемчуг", "Сакура", "Золото", "Нет"};
            };
        }
        if (variant == 2) {
            return switch (slot) {
                case 0 -> new String[]{"Крем", "Персик", "Ягода", "Мёд", "Матча", "Карамель", "Свитер", "Худи", "Кроп", "Кардиг.", "Пл.сакур", "Пл.матча", "Блейзер", "Майка", "Нет"};
                case 1 -> new String[]{"Сакура", "Персик", "Ягода", "Молочн.", "Мёд", "Спорт", "Матча"};
                case 2 -> new String[]{"Бордо", "Роза", "Ваниль", "Корица", "Шалфей", "Абрикос", "Шорты", "Джинсы", "Миди", "Палаццо", "Нет"};
                case 3 -> new String[]{"Сакура", "Персик", "Ягода", "Ваниль", "Мёд", "Полоска", "Матча"};
                case 4 -> new String[]{"Молочн.", "Розовые", "Какао", "Белые", "Бордо", "Чёрные", "Нет"};
                case 5 -> new String[]{"Крем", "Ягода", "Лоферы", "Сакура", "Белые", "Босиком"};
                default -> new String[]{"Сакура", "Золото", "Цветок", "Вишня", "Лист", "Нет"};
            };
        }
        if (variant == 3) {
            return switch (slot) {
                case 0 -> new String[]{"Сумерки", "Обсидиан", "Луна", "Слива", "Шифер", "Вино", "Свитер", "Худи", "Кроп", "Кардиг.", "Пл.слива", "Пл.вино", "Блейзер", "Майка", "Нет"};
                case 1 -> new String[]{"Фиолет.", "Бархат", "Бордо", "Жемчуг", "Аметист", "Спорт", "Изумруд"};
                case 2 -> new String[]{"Полночь", "Чёрная", "Сирень", "Винная", "Серебро", "Индиго", "Шорты", "Брюки", "Миди", "Палаццо", "Нет"};
                case 3 -> new String[]{"Сумерки", "Бархат", "Бордо", "Лунные", "Аметист", "Полоска", "Изумруд"};
                case 4 -> new String[]{"Чёрные", "Аметист", "Серебро", "Бордо", "Дымка", "Индиго", "Нет"};
                case 5 -> new String[]{"Сумерки", "Чёрные", "Лунные", "Винные", "Серебро", "Босиком"};
                default -> new String[]{"Луна", "Аметист", "Золото", "Рубин", "Лёд", "Нет"};
            };
        }
        return switch (slot) {
            case 0 -> new String[]{"Жемчуг", "Розовая", "Лаванда", "Графит", "Мята", "Какао", "Свитер", "Худи", "Кроп", "Кардиг.", "Пл.снег", "Пл.роза", "Блейзер", "Майка", "Нет"};
            case 1 -> new String[]{"Белый", "Кружево", "Сатин", "Лаванда", "Бордо", "Спорт", "Небо"};
            case 2 -> new String[]{"Графит", "Синяя", "Роза", "Крем", "Сирень", "Изумруд", "Шорты", "Джинсы", "Миди", "Палаццо", "Нет"};
            case 3 -> new String[]{"Белые", "Розовые", "Чёрные", "Лаванда", "Бордо", "Спорт", "Мята"};
            case 4 -> new String[]{"Серые", "Белые", "Чёрные", "Лаванда", "Пудра", "Синие", "Нет"};
            case 5 -> new String[]{"Графит", "Белые", "Розовые", "Шоколад", "Синие", "Босиком"};
            default -> new String[]{"Нет", "Лаванда", "Розовый", "Бархат", "Жемчуг", "Винный"};
        };
    }

    public static int[] getSlotOptionPrimaries(boolean isSara, int slot) {
        return getSlotOptionPrimaries(isSara ? 1 : 0, slot);
    }

    public static int[] getSlotOptionPrimaries(int variant, int slot) {
        if (variant == 1) {
            return switch (slot) {
                case 0 -> new int[]{0xEEF3FC, 0xCFE4FB, 0x233154, 0xFAE3D9, 0xE6DCF7, 0xD4F2F0, 0xC9E0F5, 0xD8E6F5, 0xA8CEF0, 0xE8E2F2, 0xCCE3FA, 0x2D3F6B, 0x28385E, 0xD8ECFC, 0xE1B2AA};
                case 1 -> new int[]{0xEEF3FC, 0xB9DAF8, 0x1E2C4E, 0xF7F8FE, 0xF7CFC2, 0x9F80CC, 0xDCE8F7};
                case 2 -> new int[]{0x26365E, 0x6392C7, 0xEEF1F9, 0x68548C, 0x2F6F78, 0x496387, 0xEDF2FA, 0x2D3F63, 0x6388B8, 0xEDF2FA, 0xE1B2AA};
                case 3 -> new int[]{0xEEF3FC, 0xB9DAF8, 0x1E2C4E, 0xF7F8FE, 0xF7CFC2, 0x9F80CC, 0xE4EFFC};
                case 4 -> new int[]{0x243254, 0xF0F4FC, 0x6F9CD1, 0x1F212D, 0x7A65A3, 0xF2ECE4, 0xE1B2AA};
                case 5 -> new int[]{0x253559, 0xF0F4FC, 0x5D8DC4, 0xC5CDDF, 0x614C87, 0xE1B2AA};
                default -> new int[]{0x263861, 0x5D3E8F, 0xEEF2FC, 0xC45E81, 0x344166, 0x49506A};
            };
        }
        if (variant == 2) {
            return switch (slot) {
                case 0 -> new int[]{0xF5EAE1, 0xFAD9D2, 0x8F304C, 0xF7E5C3, 0xDCEBD9, 0xD9B59C, 0xF2DCB8, 0xF2C7CF, 0xCFE8D2, 0xD9B8A3, 0xF5CFD6, 0xD2E6CF, 0x6E493C, 0xFAF0E4, 0xEFBEB3};
                case 1 -> new int[]{0xFCEBE8, 0xF9D0C5, 0x8F2D49, 0xFDF4E8, 0xF5D79F, 0xF5DFE3, 0xD2E6CC};
                case 2 -> new int[]{0x6B283F, 0xB56075, 0xF3E7D8, 0x7A4B3D, 0x5A7D60, 0xD99375, 0xDEC5A8, 0x7A9EC2, 0xB56E7F, 0xE8D4B7, 0xEFBEB3};
                case 3 -> new int[]{0xFCEBE8, 0xF9D0C5, 0x8F2D49, 0xFDF4E8, 0xF5D79F, 0xFCEEF0, 0xD2E6CC};
                case 4 -> new int[]{0xF0E1DC, 0xF2CCD2, 0x6E4C42, 0xFCF6F2, 0x5E2336, 0x241C20, 0xEFBEB3};
                case 5 -> new int[]{0xF2E3DC, 0x8F304C, 0x6E4736, 0xE8A2B2, 0xFAF5F2, 0xEFBEB3};
                default -> new int[]{0xB84664, 0xB87638, 0xE8D8D0, 0x78223A, 0x5A8056, 0x6E4C4A};
            };
        }
        if (variant == 3) {
            return switch (slot) {
                case 0 -> new int[]{0x453D5C, 0x1E1A2B, 0xE5DFF5, 0x5C2D4F, 0x31374F, 0x4D1F30, 0x563963, 0x353245, 0x63223A, 0x2D2838, 0x493166, 0x5E2138, 0x221E30, 0x262233, 0xDCB8BE};
                case 1 -> new int[]{0x261A30, 0x17141F, 0x591E34, 0xE6DFF5, 0x634399, 0x2D2942, 0x1D403D};
                case 2 -> new int[]{0x32224A, 0x1C1824, 0x6A588F, 0x4F1E31, 0x8E8AA6, 0x232852, 0x221E2B, 0x1E1B26, 0x362752, 0x2F2C3D, 0xDCB8BE};
                case 3 -> new int[]{0x261A30, 0x17141F, 0x591E34, 0xE6DFF5, 0x634399, 0x2A223B, 0x1D403D};
                case 4 -> new int[]{0x1C1726, 0x3B295C, 0xCFC6E0, 0x3D1726, 0x2F2D3B, 0x1C2142, 0xDCB8BE};
                case 5 -> new int[]{0x352D47, 0x1A1624, 0xE8E2F5, 0x4A1B2C, 0x9E97B8, 0xDCB8BE};
                default -> new int[]{0x1E142C, 0x4A2B7A, 0x241A33, 0x4D192B, 0x1C2845, 0x3D3452};
            };
        }
        return switch (slot) {
            case 0 -> new int[]{0xF2F3FA, 0xF8DCE6, 0xE3DDF8, 0x34364A, 0xD9F2EA, 0xD6BFB2, 0xECE2D5, 0x959EB5, 0xF5F2F7, 0xB99F94, 0xE6E1F4, 0xE8C0CF, 0x393E56, 0x49465E, 0xE1B2AA};
            case 1 -> new int[]{0xF5F5FB, 0xF7C8D8, 0x252635, 0xCFC4F2, 0x7D2940, 0xDFE4F2, 0xC8E0F7};
            case 2 -> new int[]{0x2F3246, 0x263358, 0x8C5368, 0xEDE4D8, 0x74689C, 0x2D574C, 0x5C789E, 0x3F5478, 0x49455C, 0xDED4C8, 0xE1B2AA};
            case 3 -> new int[]{0xF5F5FB, 0xF6C5D6, 0x242533, 0xCDC2F0, 0x7D2940, 0xDDE3F2, 0xBFE8DC};
            case 4 -> new int[]{0x2F3040, 0xF2F3F9, 0x1E1F29, 0x8C80B8, 0xC88FA3, 0x253152, 0xE1B2AA};
            case 5 -> new int[]{0x2E3142, 0xEFF1F8, 0xDF9DB2, 0x5E4033, 0x243154, 0xE1B2AA};
            default -> new int[]{0x49506A, 0x9E8EE0, 0xD97FA0, 0x242636, 0xEFF1FB, 0x7E2A42};
        };
    }

    public static int[] getSlotOptionSecondaries(boolean isSara, int slot) {
        return getSlotOptionSecondaries(isSara ? 1 : 0, slot);
    }

    public static int[] getSlotOptionSecondaries(int variant, int slot) {
        if (variant == 1) {
            return switch (slot) {
                case 0 -> new int[]{0x24345A, 0x5E8CC4, 0x9BC4F2, 0xD49A84, 0xA48FD1, 0x6DB5B0, 0x7EA8CF, 0x89A8C9, 0x5587BD, 0xA494C2, 0x4F80B8, 0x8AB4E8, 0x141E38, 0x679BD1, 0xC48883};
                case 1 -> new int[]{0x213054, 0xF2F8FF, 0x456199, 0xD5DDF2, 0xFFF5F2, 0xDFD1F5, 0x284575};
                case 2 -> new int[]{0x18233F, 0x3F6796, 0xC5CDE0, 0x44355E, 0x1D4950, 0x2E415C, 0xB8C6DE, 0x1A263D, 0x3E5B82, 0xA9B9D4, 0xC48883};
                case 3 -> new int[]{0x213054, 0xF2F8FF, 0x4A68A6, 0xD5DDF2, 0xFFF5F2, 0xE4D8F7, 0x365A8F};
                case 4 -> new int[]{0x5E88C2, 0x79ACE6, 0xBDD7F5, 0x434A66, 0xC8B8EB, 0xCFC3B4, 0xC48883};
                case 5 -> new int[]{0xEEF3FC, 0x8CB4E6, 0xEEF5FD, 0x55607C, 0xE4DCF5, 0xC48883};
                default -> new int[]{0x7EB2EC, 0xB996F0, 0xA4BEE6, 0xF5B8CD, 0xE0B965, 0x7781A3};
            };
        }
        if (variant == 2) {
            return switch (slot) {
                case 0 -> new int[]{0x9E3B56, 0xD47482, 0xF8E6E2, 0xB87642, 0x6C8F68, 0x7C4C3A, 0xBA925C, 0xBF7C89, 0x78A87E, 0x966D56, 0xB04864, 0x5E825A, 0x3E251C, 0xCF9E84, 0xD29388};
                case 1 -> new int[]{0xB54461, 0xFFF5F2, 0xD67892, 0xD9B89C, 0xFFF8EA, 0x9E3B56, 0xF4FAF2};
                case 2 -> new int[]{0x34111D, 0x733144, 0xC9B09A, 0x4A2A21, 0x364F3A, 0x9C5C42, 0xA68B6C, 0x4D6F94, 0x783E4D, 0xAD906C, 0xD29388};
                case 3 -> new int[]{0xB54461, 0xFFF5F2, 0xD67892, 0xD9B89C, 0xFFF8EA, 0xB84B68, 0xF4FAF2};
                case 4 -> new int[]{0xB84664, 0xC76981, 0xBFA095, 0xDEB8BE, 0xA85168, 0x5E3C48, 0xD29388};
                case 5 -> new int[]{0x9E3B56, 0xFCEBE8, 0xE8D0BE, 0xFFF5F7, 0xD9A4A8, 0xD29388};
                default -> new int[]{0xFFC9D6, 0xF7D894, 0xFFF7F2, 0xE07D96, 0xC7E3C3, 0xA67B78};
            };
        }
        if (variant == 3) {
            return switch (slot) {
                case 0 -> new int[]{0xB7A6E0, 0x9F88D6, 0x4C3875, 0xD4B5E6, 0xC5D1F5, 0xCF9CB3, 0x2F1C38, 0x1C1A26, 0x360F1E, 0x181521, 0xB8A0EB, 0xD48AA5, 0x0E0B16, 0x0F0D16, 0xBA8C96};
                case 1 -> new int[]{0x9B82C7, 0x4A3D66, 0xA65373, 0x5C4685, 0xC5B0ED, 0x8978B8, 0x619E96};
                case 2 -> new int[]{0x160F24, 0x0E0B14, 0x3C3054, 0x290E19, 0x4D4A61, 0x121530, 0x120F17, 0x0E0C14, 0x1D142E, 0x171521, 0xBA8C96};
                case 3 -> new int[]{0x9B82C7, 0x4A3D66, 0xA65373, 0x5C4685, 0xC5B0ED, 0xA490CF, 0x619E96};
                case 4 -> new int[]{0xB5A2E0, 0xB8A0E6, 0x524275, 0xA6607A, 0x666080, 0x7382C4, 0xBA8C96};
                case 5 -> new int[]{0xB5A2E0, 0x6E608A, 0x4D3A73, 0xC7A4B4, 0x2F2740, 0xBA8C96};
                default -> new int[]{0xE8E2FA, 0xD8C2FF, 0xE6C675, 0xE08BA6, 0xA8D1FF, 0x736591};
            };
        }
        return switch (slot) {
            case 0 -> new int[]{0xCFD4EA, 0xD9A4B8, 0xB3A6DE, 0x5E6282, 0x8FC8B6, 0x8F6B5A, 0xB8A58F, 0x5E6680, 0xC8BDD9, 0x7D6359, 0x8B7EC2, 0x9E546F, 0x1F2336, 0x2D2B3D, 0xC48883};
            case 1 -> new int[]{0xD7D8EC, 0xFFFFFF, 0x454761, 0xF2EEFC, 0xB55670, 0x4F5C82, 0xEDF5FD};
            case 2 -> new int[]{0x1F2130, 0x17203A, 0x593040, 0xC9B8A3, 0x4B416C, 0x1B362F, 0x3B4E6B, 0x25334D, 0x292638, 0x9E9080, 0xC48883};
            case 3 -> new int[]{0xD4D6EA, 0xFFF5F8, 0x494C66, 0xF3F0FC, 0xBD5C77, 0x4B5982, 0xEFFAF6};
            case 4 -> new int[]{0x4A4C64, 0xCCD0E4, 0x3C3E52, 0xC5BBE8, 0xEDD0DA, 0x4D6094, 0xC48883};
            case 5 -> new int[]{0xECEEF7, 0xB9BFD6, 0xFFF2F6, 0xC9B3A1, 0xDDE4F5, 0xC48883};
            default -> new int[]{0x7781A3, 0xD8D0FA, 0xF8D2DF, 0x8FA4DC, 0xC6CDE8, 0xC45B78};
        };
    }

    protected String getEntityTranslationKey() {
        return switch (getVariantId()) {
            case 1 -> "entity.yukicompanion.sara";
            case 2 -> "entity.yukicompanion.hana";
            case 3 -> "entity.yukicompanion.luna";
            default -> "entity.yukicompanion.yuki";
        };
    }

    @Override
    public Text getDisplayName() {
        return Text.translatable(getEntityTranslationKey());
    }

    @Nullable
    @Override
    public ScreenHandler createMenu(int syncId, PlayerInventory playerInventory, PlayerEntity player) {
        return new YukiMenuScreenHandler(syncId, playerInventory, this);
    }

    /**
     * Override TameableEntity#setOwner so vanilla Criteria.TAME_ANIMAL ("Друг человека")
     * never triggers for Yuki. Instead we grant Yuki's own custom advancement branch.
     */
    @Override
    public void setOwner(PlayerEntity player) {
        this.setTamed(true);
        this.setOwnerUuid(player.getUuid());
        if (player instanceof ServerPlayerEntity serverPlayer) {
            YukiAdvancements.grant(serverPlayer, "root");
            YukiAdvancements.grant(serverPlayer, "first_meeting");
        }
    }

    private void grantOwnerAdvancement(String id) {
        if (!this.getWorld().isClient && this.getOwner() instanceof ServerPlayerEntity sp) {
            YukiAdvancements.grant(sp, "root");
            YukiAdvancements.grant(sp, id);
        }
    }

    // ------------------------------------------------------------------
    // Getters / Setters for model, renderer & menu
    // ------------------------------------------------------------------

    public SimpleInventory getYukiInventory() {
        return this.yukiInventory;
    }

    public int getUsedInventorySlots() {
        int used = 0;
        for (int i = 0; i < INVENTORY_SIZE; i++) {
            if (!this.yukiInventory.getStack(i).isEmpty()) used++;
        }
        return used;
    }

    public boolean isInventoryFull() {
        for (int i = 0; i < INVENTORY_SIZE; i++) {
            ItemStack s = this.yukiInventory.getStack(i);
            if (s.isEmpty() || s.getCount() < s.getMaxCount()) return false;
        }
        return true;
    }

    public int getExpression() {
        return this.dataTracker.get(EXPRESSION);
    }

    public int getBlinkPhase() {
        return this.blinkPhase;
    }

    public boolean areStockingsOn() {
        return this.dataTracker.get(STOCKINGS_ON);
    }

    public void setStockingsOn(boolean on) {
        this.dataTracker.set(STOCKINGS_ON, on);
    }

    public boolean isAmbientSitting() {
        return this.dataTracker.get(AMBIENT_SITTING);
    }

    public void setAmbientSitting(boolean sitting) {
        this.dataTracker.set(AMBIENT_SITTING, sitting);
    }

    public boolean isVisuallySitting() {
        return !this.isSleepingInBed() && (this.isInSittingPose() || this.isAmbientSitting());
    }

    public int getBedMode() {
        return this.dataTracker.get(BED_MODE);
    }

    public int getBedAnimTicks() {
        return this.dataTracker.get(BED_ANIM_TICKS);
    }

    public boolean isSleepingInBed() {
        return this.dataTracker.get(SLEEPING_BED) || this.sleepRequested;
    }

    public void requestSleep(PlayerEntity player) {
        if (this.isSleepingInBed() || this.dataTracker.get(BED_MODE) != BED_NONE) {
            this.wakeUpFromBed();
            player.sendMessage(Text.literal("Юки встала с кровати."), true);
            return;
        }
        if (findNearestBedHead(this.getWorld(), this.getBlockPos()) == null) {
            player.sendMessage(Text.literal("Рядом нет кровати для Юки."), true);
            return;
        }
        this.setAmbientSitting(false);
        this.setSitting(false);
        this.dataTracker.set(GATHER_ACTIVE, GATHER_NONE);
        this.dataTracker.set(ACTION_MODE, ACTION_FOLLOW);
        this.hugPendingTicks = 0;
        this.dataTracker.set(HUG_TICKS, 0);
        this.setTarget(null);
        this.sleepRequested = true;
        this.bedKeepSleeping = true;
        this.dataTracker.set(SLEEPING_BED, true);
        this.setTemporaryExpression(EXPR_SLEEPY, 40);
        player.sendMessage(Text.literal("Юки идёт ложиться на кровать."), true);
    }

    public void wakeUpFromBed() {
        boolean wasInBed = this.dataTracker.get(BED_MODE) != BED_NONE || this.hasNoGravity();
        this.sleepRequested = false;
        this.bedKeepSleeping = false;
        this.dataTracker.set(SLEEPING_BED, false);
        this.dataTracker.set(BED_MODE, BED_NONE);
        this.dataTracker.set(BED_ANIM_TICKS, 0);
        this.setNoGravity(false);
        if (wasInBed && this.bedExitPos != null) {
            this.refreshPositionAndAngles(
                    this.bedExitPos.getX() + 0.5D,
                    this.bedExitPos.getY(),
                    this.bedExitPos.getZ() + 0.5D,
                    this.getYaw(),
                    0.0F);
        }
        this.bedExitPos = null;
    }

    @Nullable
    private static BlockPos findNearestBedHead(World world, BlockPos origin) {
        BlockPos.Mutable pos = new BlockPos.Mutable();
        BlockPos best = null;
        double bestDistSq = Double.MAX_VALUE;
        for (int dx = -12; dx <= 12; dx++) {
            for (int dz = -12; dz <= 12; dz++) {
                for (int dy = -3; dy <= 4; dy++) {
                    pos.set(origin.getX() + dx, origin.getY() + dy, origin.getZ() + dz);
                    BlockState state = world.getBlockState(pos);
                    if (state.getBlock() instanceof BedBlock) {
                        BlockPos headPos = state.get(BedBlock.PART) == BedPart.HEAD
                                ? pos.toImmutable()
                                : pos.offset(state.get(BedBlock.FACING)).toImmutable();
                        double dSq = headPos.getSquaredDistance(origin);
                        if (dSq < bestDistSq) {
                            bestDistSq = dSq;
                            best = headPos;
                        }
                    }
                }
            }
        }
        return best;
    }

    @Nullable
    private static BlockPos findNearestBedHead(World world, YukiEntity yuki) {
        BlockPos origin = yuki.getBlockPos();
        if (yuki.hasHome()) {
            BlockPos.Mutable pos = new BlockPos.Mutable();
            BlockPos bestHome = null;
            double bestDistSq = Double.MAX_VALUE;
            for (int x = yuki.homeMinX; x <= yuki.homeMaxX; x++) {
                for (int z = yuki.homeMinZ; z <= yuki.homeMaxZ; z++) {
                    for (int y = yuki.homeMinY; y <= Math.min(yuki.homeMaxY, yuki.homeMinY + 3); y++) {
                        pos.set(x, y, z);
                        BlockState state = world.getBlockState(pos);
                        if (state.getBlock() instanceof BedBlock) {
                            BlockPos headPos = state.get(BedBlock.PART) == BedPart.HEAD
                                    ? pos.toImmutable()
                                    : pos.offset(state.get(BedBlock.FACING)).toImmutable();
                            double dSq = headPos.getSquaredDistance(origin);
                            if (dSq < bestDistSq) {
                                bestDistSq = dSq;
                                bestHome = headPos;
                            }
                        }
                    }
                }
            }
            if (bestHome != null) return bestHome;
        }
        return findNearestBedHead(world, origin);
    }

    public int getTalkTicks() {
        return this.dataTracker.get(TALK_TICKS);
    }

    public void setTalkTicks(int ticks) {
        this.dataTracker.set(TALK_TICKS, Math.max(0, ticks));
    }

    public boolean hasHome() {
        return this.hasHome;
    }

    public void setHomeBounds(int minX, int minY, int minZ, int maxX, int maxY, int maxZ) {
        this.hasHome = true;
        this.homeMinX = minX;
        this.homeMinY = minY;
        this.homeMinZ = minZ;
        this.homeMaxX = maxX;
        this.homeMaxY = maxY;
        this.homeMaxZ = maxZ;
    }

    public boolean isInsideHome(BlockPos pos) {
        if (!this.hasHome) return false;
        return pos.getX() >= homeMinX && pos.getX() <= homeMaxX
                && pos.getY() >= homeMinY && pos.getY() <= homeMaxY + 1
                && pos.getZ() >= homeMinZ && pos.getZ() <= homeMaxZ;
    }

    public BlockPos getHomeCenter() {
        return new BlockPos(
                (homeMinX + homeMaxX) / 2,
                homeMinY,
                (homeMinZ + homeMaxZ) / 2
        );
    }

    public String getHomeSizeText() {
        int sx = Math.max(1, homeMaxX - homeMinX + 1);
        int sz = Math.max(1, homeMaxZ - homeMinZ + 1);
        int sy = Math.max(1, homeMaxY - homeMinY + 1);
        return sx + "×" + sz + "×" + sy;
    }

    public int getGreetTicks() {
        return this.dataTracker.get(GREET_TICKS);
    }

    public int getInspectTicks() {
        return this.dataTracker.get(INSPECT_TICKS);
    }

    public ItemStack getInspectStack() {
        return this.dataTracker.get(INSPECT_STACK);
    }

    public int getHugTicks() {
        return this.dataTracker.get(HUG_TICKS);
    }

    public int getInteractMode() {
        return this.dataTracker.get(INTERACT_MODE);
    }

    public int getInteractTicks() {
        return this.dataTracker.get(INTERACT_TICKS);
    }

    @Nullable
    public UUID getInteractPlayerUuid() {
        return this.dataTracker.get(INTERACT_PLAYER).orElse(null);
    }

    @Nullable
    public static YukiEntity findActiveInteractionFor(PlayerEntity player) {
        if (player == null || player.getWorld() == null) return null;
        UUID pid = player.getUuid();
        List<YukiEntity> list = player.getWorld().getEntitiesByClass(
                YukiEntity.class,
                player.getBoundingBox().expand(6.0D, 3.0D, 6.0D),
                e -> e.isAlive()
                        && e.getInteractMode() != INTERACT_NONE
                        && e.getInteractTicks() > 0
                        && pid.equals(e.getInteractPlayerUuid())
        );
        return list.isEmpty() ? null : list.get(0);
    }

    public void clearSwingState() {
        this.handSwinging = false;
        this.handSwingTicks = 0;
        this.handSwingProgress = 0.0F;
        this.lastHandSwingProgress = 0.0F;
        this.clearActiveItem();
    }

    public void clearInteraction() {
        this.hugPendingTicks = 0;
        this.pendingInteractMode = INTERACT_NONE;
        this.pendingInteractTicks = 0;
        this.pendingInteractPlayer = null;
        this.spankImpactDone = false;
        this.dataTracker.set(HUG_TICKS, 0);
        this.dataTracker.set(INTERACT_MODE, INTERACT_NONE);
        this.dataTracker.set(INTERACT_TICKS, 0);
        this.dataTracker.set(INTERACT_PLAYER, Optional.empty());
    }

    public int getActionMode() {
        return this.dataTracker.get(ACTION_MODE);
    }

    public void cancelAllActionsAndRoam(@Nullable PlayerEntity player) {
        this.wakeUpFromBed();
        this.clearInteraction();
        this.clearSwingState();
        this.dataTracker.set(GATHER_ACTIVE, GATHER_NONE);
        this.dataTracker.set(ACTION_MODE, ACTION_FREE);
        this.setAmbientSitting(false);
        this.setSitting(false);
        this.setTarget(null);
        this.navigation.stop();
        if (this.dataTracker.get(EXPRESSION) == EXPR_COMBAT) {
            this.expressionTimer = 0;
            this.dataTracker.set(EXPRESSION, EXPR_IDLE);
        }
        if (player != null) {
            player.sendMessage(Text.literal(this.getCompanionName() + " перешла в свободное перемещение."), true);
        }
    }

    public void setActionMode(int mode) {
        this.wakeUpFromBed();
        this.clearInteraction();
        this.clearSwingState();
        this.dataTracker.set(ACTION_MODE, mode);
        this.dataTracker.set(GATHER_ACTIVE, GATHER_NONE);
        this.setAmbientSitting(false);
        this.setTarget(null);
        this.navigation.stop();
        if (this.dataTracker.get(EXPRESSION) == EXPR_COMBAT) {
            this.expressionTimer = 0;
            this.dataTracker.set(EXPRESSION, EXPR_IDLE);
        }
        if (mode == ACTION_SIT) {
            this.setSitting(true);
            this.setTemporaryExpression(EXPR_SLEEPY, 35);
        } else {
            this.setSitting(false);
            if (mode == ACTION_FOLLOW) {
                this.setTemporaryExpression(EXPR_HAPPY, 35);
            }
        }
    }

    private void queueInteraction(PlayerEntity player, int mode) {
        this.wakeUpFromBed();
        this.clearSwingState();
        this.setAmbientSitting(false);
        this.setSitting(false);
        this.setTarget(null);
        this.dataTracker.set(GATHER_ACTIVE, GATHER_NONE);
        this.dataTracker.set(ACTION_MODE, ACTION_FOLLOW);
        this.neglectTicks = 0;
        double startDistSq = (mode == INTERACT_HUG || mode == INTERACT_SQUEEZE || mode == INTERACT_THIGH_STROKE) ? 2.6D : 2.9D;
        if (this.squaredDistanceTo(player) <= startDistSq) {
            startInteractionNow(player, mode);
        } else {
            this.pendingInteractMode = mode;
            this.pendingInteractTicks = 80;
            this.pendingInteractPlayer = player.getUuid();
            this.hugPendingTicks = (mode == INTERACT_HUG) ? 80 : 0;
            this.getNavigation().startMovingTo(player, 0.92D);
        }
    }

    public void requestHug(PlayerEntity player) {
        queueInteraction(player, INTERACT_HUG);
    }

    public void requestHeadpat(PlayerEntity player) {
        queueInteraction(player, INTERACT_HEADPAT);
    }

    public void requestSpank(PlayerEntity player) {
        queueInteraction(player, INTERACT_SPANK);
    }

    public void requestSqueeze(PlayerEntity player) {
        queueInteraction(player, INTERACT_SQUEEZE);
    }

    public void requestThighStroke(PlayerEntity player) {
        queueInteraction(player, INTERACT_THIGH_STROKE);
    }

    private void startHugNow(PlayerEntity player) {
        startInteractionNow(player, INTERACT_HUG);
    }

    public static float computeInteractionBodyYaw(PlayerEntity player, YukiEntity companion) {
        double dx = companion.getX() - player.getX();
        double dz = companion.getZ() - player.getZ();
        return (float) (Math.atan2(dz, dx) * (180.0D / Math.PI)) - 90.0F;
    }

    private void faceYawTowards(double dx, double dz) {
        float targetYaw = (float) (Math.atan2(dz, dx) * (180.0D / Math.PI)) - 90.0F;
        this.setYaw(targetYaw);
        this.setBodyYaw(targetYaw);
        this.setHeadYaw(targetYaw);
        this.prevYaw = targetYaw;
        this.prevBodyYaw = targetYaw;
        this.prevHeadYaw = targetYaw;
    }

    public static double getInteractTargetDist(int mode) {
        return mode == INTERACT_HUG ? 0.45D
                : mode == INTERACT_SQUEEZE ? 0.67D
                : mode == INTERACT_SPANK ? 0.56D
                : mode == INTERACT_THIGH_STROKE ? 0.80D
                : 0.46D;
    }

    private void startInteractionNow(PlayerEntity player, int mode) {
        this.hugPendingTicks = 0;
        this.pendingInteractMode = INTERACT_NONE;
        this.pendingInteractTicks = 0;
        this.pendingInteractPlayer = null;
        this.spankImpactDone = false;
        this.clearSwingState();
        this.navigation.stop();

        double dx = player.getX() - this.getX();
        double dz = player.getZ() - this.getZ();

        this.dataTracker.set(INTERACT_MODE, mode);
        this.dataTracker.set(INTERACT_PLAYER, Optional.of(player.getUuid()));

        double dist = Math.hypot(dx, dz);
        double targetDist = getInteractTargetDist(mode);
        if (dist > 0.05D && (dist > targetDist + 0.06D || dist < targetDist - 0.14D)) {
            double standX = player.getX() - (dx / dist) * targetDist;
            double standZ = player.getZ() - (dz / dist) * targetDist;
            this.refreshPositionAndAngles(standX, this.getY(), standZ, this.getYaw(), this.getPitch());
        } else if (dist <= 0.05D) {
            float yawRad = (float) Math.toRadians(player.getYaw());
            double standX = player.getX() - Math.sin(yawRad) * targetDist;
            double standZ = player.getZ() + Math.cos(yawRad) * targetDist;
            this.refreshPositionAndAngles(standX, this.getY(), standZ, this.getYaw(), this.getPitch());
        }
        float lockYaw = computeInteractionBodyYaw(player, this);
        player.setBodyYaw(lockYaw);
        player.prevBodyYaw = lockYaw;

        if (mode == INTERACT_HUG) {
            faceYawTowards(player.getX() - this.getX(), player.getZ() - this.getZ());
            this.dataTracker.set(HUG_TICKS, 1);
            this.dataTracker.set(INTERACT_TICKS, 1);
            this.dataTracker.set(MOOD, 1);
            this.setTemporaryExpression(EXPR_SHY, 80);
            this.spawnHeartParticles();
            if (player instanceof ServerPlayerEntity sp) {
                YukiAdvancements.grant(sp, "root");
                YukiAdvancements.grant(sp, "first_hug");
            }
            if (this.hugCooldown == 0) {
                addRelationshipPoints(18);
                this.hugCooldown = 1800;
                this.dataTracker.set(LAST_REPLY, "Спасибо... с тобой так тепло и спокойно.");
            } else {
                this.dataTracker.set(LAST_REPLY, "Ещё обнимашки? Я не против.");
            }
            player.sendMessage(Text.literal("Обнимашки · нажми Shift, чтобы отпустить"), true);
        } else if (mode == INTERACT_HEADPAT) {
            faceYawTowards(player.getX() - this.getX(), player.getZ() - this.getZ());
            this.dataTracker.set(HUG_TICKS, 0);
            this.dataTracker.set(INTERACT_TICKS, 1);
            this.dataTracker.set(MOOD, 1);
            this.setTemporaryExpression(EXPR_HAPPY, 80);
            this.spawnHeartParticles();
            if (this.headpatCooldown == 0) {
                addRelationshipPoints(10);
                this.headpatCooldown = 900;
                this.dataTracker.set(LAST_REPLY, "Ммм... так приятно, когда ты гладишь по голове.");
            } else {
                this.dataTracker.set(LAST_REPLY, "Хе-хе, ещё чуть-чуть...");
            }
            player.sendMessage(Text.literal("Гладишь по голове · нажми Shift, чтобы остановиться"), true);
        } else if (mode == INTERACT_SPANK) {
            // Turn her back toward the player; model glances back over her shoulder with hand by her mouth
            faceYawTowards(-(player.getX() - this.getX()), -(player.getZ() - this.getZ()));
            this.dataTracker.set(HUG_TICKS, 0);
            this.dataTracker.set(INTERACT_TICKS, 1);
            this.dataTracker.set(MOOD, 2);
            this.setTemporaryExpression(EXPR_SHY, 80);
            if (this.spankCooldown == 0) {
                addRelationshipPoints(4);
                this.spankCooldown = 1200;
                this.dataTracker.set(LAST_REPLY, "Ай! Ну и проказник же ты...!");
            } else {
                this.dataTracker.set(LAST_REPLY, "Э-эй, хватит дразниться!");
            }
            player.sendMessage(Text.literal("Шлёп-шлёп · нажми Shift, чтобы остановиться"), true);
        } else if (mode == INTERACT_SQUEEZE) {
            // Still, blushing-only chest interaction (no laughing, steady symmetrical hands)
            faceYawTowards(player.getX() - this.getX(), player.getZ() - this.getZ());
            this.dataTracker.set(HUG_TICKS, 0);
            this.dataTracker.set(INTERACT_TICKS, 1);
            this.dataTracker.set(MOOD, 2);
            this.setTemporaryExpression(EXPR_SHY, 80);
            this.spawnHeartParticles();
            if (this.squeezeCooldown == 0) {
                addRelationshipPoints(6);
                this.squeezeCooldown = 1000;
                this.dataTracker.set(LAST_REPLY, "Н-не надо так... я же смущаюсь...");
            } else {
                this.dataTracker.set(LAST_REPLY, "М-мне так неловко... перестань...");
            }
            player.sendMessage(Text.literal("Жмякаешь · нажми Shift, чтобы остановиться"), true);
        } else if (mode == INTERACT_THIGH_STROKE) {
            // Romantic kneeling bare-thigh caress right beneath the pleated skirt edge (above stocking cuff)
            faceYawTowards(player.getX() - this.getX(), player.getZ() - this.getZ());
            this.dataTracker.set(HUG_TICKS, 0);
            this.dataTracker.set(INTERACT_TICKS, 1);
            this.dataTracker.set(MOOD, 1);
            this.setTemporaryExpression(EXPR_SHY, 80);
            this.spawnHeartParticles();
            if (this.thighStrokeCooldown == 0) {
                addRelationshipPoints(18);
                this.thighStrokeCooldown = 1100;
                this.dataTracker.set(LAST_REPLY, "А-ах... т-ты так нежно гладишь... у меня аж дыхание перехватило...");
            } else {
                this.dataTracker.set(LAST_REPLY, "М-мне так тепло и стыдно... только смотри мне в глаза...");
            }
            player.sendMessage(Text.literal("По бедру · нажми Shift, чтобы остановиться"), true);
        }
    }

    public int getGatherSelection() {
        return this.dataTracker.get(GATHER_SEL);
    }

    public void setGatherSelection(int sel) {
        this.dataTracker.set(GATHER_SEL, Math.max(1, Math.min(4, sel)));
    }

    public int getGatherTarget() {
        return this.dataTracker.get(GATHER_TARGET);
    }

    public void setGatherTarget(int qty) {
        this.dataTracker.set(GATHER_TARGET, Math.max(0, Math.min(512, qty)));
    }

    public int getGatherCount() {
        return this.dataTracker.get(GATHER_COUNT);
    }

    public boolean isGathering() {
        return this.dataTracker.get(GATHER_ACTIVE) != GATHER_NONE;
    }

    public int getGatherActiveType() {
        return this.dataTracker.get(GATHER_ACTIVE);
    }

    public String getGatherTypeName() {
        int t = isGathering() ? getGatherActiveType() : getGatherSelection();
        if (t == GATHER_FOOD) return "еду";
        if (t == GATHER_WOOD) return "деревья";
        if (t == GATHER_STONE) return "камень";
        if (t == GATHER_ORE) return "руду";
        return "ресурсы";
    }

    public void toggleGathering(PlayerEntity player) {
        if (isGathering()) {
            this.dataTracker.set(GATHER_ACTIVE, GATHER_NONE);
            this.clearSwingState();
            this.setTarget(null);
            this.navigation.stop();
            if (this.dataTracker.get(EXPRESSION) == EXPR_COMBAT) {
                this.expressionTimer = 0;
                this.dataTracker.set(EXPRESSION, EXPR_IDLE);
            }
            player.sendMessage(Text.literal(this.getCompanionName() + " остановила добычу."), true);
        } else {
            this.wakeUpFromBed();
            this.clearInteraction();
            this.clearSwingState();
            this.setAmbientSitting(false);
            this.setSitting(false);
            this.dataTracker.set(ACTION_MODE, ACTION_FOLLOW);
            this.dataTracker.set(GATHER_COUNT, 0);
            this.dataTracker.set(GATHER_ACTIVE, getGatherSelection());
            this.setTemporaryExpression(EXPR_COMBAT, 35);
            if (player instanceof ServerPlayerEntity sp) {
                YukiAdvancements.grant(sp, "root");
                YukiAdvancements.grant(sp, "first_gather");
            }
            player.sendMessage(Text.literal(this.getCompanionName() + " пошла добывать " + getGatherTypeName() + "."), true);
        }
    }

    private void finishGathering(String msg) {
        this.dataTracker.set(GATHER_ACTIVE, GATHER_NONE);
        this.clearSwingState();
        this.setTarget(null);
        this.navigation.stop();
        this.setTemporaryExpression(EXPR_HAPPY, 60);
        LivingEntity owner = this.getOwner();
        if (owner instanceof PlayerEntity p) {
            p.sendMessage(Text.literal(msg), true);
        }
    }

    // ------------------------------------------------------------------
    // Relationship System (8 exact tiers, slow meaningful progress + decay)
    // ------------------------------------------------------------------

    public int getRelationshipPoints() {
        return this.dataTracker.get(REL_POINTS);
    }

    public int getRelationshipTier() {
        int pts = getRelationshipPoints();
        for (int i = 7; i >= 0; i--) {
            if (pts >= TIER_FLOORS[i]) return i;
        }
        return 0;
    }

    public String getRelationshipTierName() {
        return TIER_NAMES[getRelationshipTier()];
    }

    public int getTierFloorPoints() {
        return TIER_FLOORS[getRelationshipTier()];
    }

    public int getNextTierPoints() {
        int t = getRelationshipTier();
        return t >= 7 ? MAX_RELATIONSHIP : TIER_FLOORS[t + 1];
    }

    public boolean isUpset() {
        return this.dataTracker.get(MOOD) == 4;
    }

    public String getMoodLabel() {
        int m = this.dataTracker.get(MOOD);
        if (m == 1) return "Радостна";
        if (m == 2) return "Смущается";
        if (m == 3) return "Скучает";
        if (m == 4) return "Расстроена";
        return "Спокойна";
    }

    public String getTogetherTimeLabel() {
        int mins = this.dataTracker.get(TOGETHER_MINUTES);
        if (mins < 60) return mins + " мин.";
        return (mins / 60) + " ч. " + (mins % 60) + " м.";
    }

    public String getLastReply() {
        return this.dataTracker.get(LAST_REPLY);
    }

    private TrackedData<Integer> cdKey(int idx) {
        if (idx == 0) return CD0;
        if (idx == 1) return CD1;
        if (idx == 2) return CD2;
        if (idx == 3) return CD3;
        if (idx == 4) return CD4;
        return CD5;
    }

    public int getTopicCooldownSeconds(int idx) {
        return Math.max(0, (this.dataTracker.get(cdKey(idx)) + 19) / 20);
    }

    private void addRelationshipPoints(int delta) {
        int cur = this.dataTracker.get(REL_POINTS);
        int next = Math.max(0, Math.min(MAX_RELATIONSHIP, cur + delta));
        this.dataTracker.set(REL_POINTS, next);
        int tier = getRelationshipTier();
        if (tier >= 4) grantOwnerAdvancement("true_friends");
        if (tier >= 7) grantOwnerAdvancement("in_love");
    }

    public void handleConversation(PlayerEntity player, int topicIdx) {
        if (topicIdx < 0 || topicIdx > 5) return;
        if (this.dataTracker.get(cdKey(topicIdx)) > 0) {
            this.dataTracker.set(LAST_REPLY, "Дай мне немного подумать — давай чуть позже.");
            return;
        }
        int tier = getRelationshipTier();
        int[] reqTier = {0, 0, 0, 1, 2, 3};
        if (tier < reqTier[topicIdx]) {
            this.dataTracker.set(LAST_REPLY, "Мы пока недостаточно близки для этого...");
            return;
        }

        this.neglectTicks = 0;
        boolean wasUpset = isUpset();
        float dim = this.dailyTalkCount < 6 ? 1.0F : (this.dailyTalkCount < 12 ? 0.55F : 0.25F);
        this.dailyTalkCount++;

        int gain;
        int cdTicks;
        String reply;
        int expr = EXPR_HAPPY;
        int mood = 1;

        switch (topicIdx) {
            case 0: // О погоде
                gain = Math.max(2, Math.round((wasUpset ? 12 : 10) * dim));
                cdTicks = 1200; // 60s
                reply = this.getWorld().isRaining()
                        ? "Дождь красивый, когда стоишь под крышей рядом с кем-то."
                        : "Приятный день. Хорошо просто погулять вместе.";
                break;
            case 1: // О цветах
                gain = Math.max(3, Math.round(14 * dim));
                cdTicks = 1500; // 75s
                reply = "Мне нравятся белые и голубые цветы — они тихие и нежные.";
                break;
            case 2: // Приключения
                gain = Math.max(4, Math.round(18 * dim));
                cdTicks = 1800; // 90s
                reply = "Если рядом будешь ты, я не боюсь даже глубоких пещер!";
                break;
            case 3: // Комплимент
                gain = Math.max(5, Math.round((tier >= 2 ? 26 : 16) * dim));
                cdTicks = 2400; // 2 min
                expr = EXPR_SHY;
                mood = 2;
                reply = tier >= 4
                        ? "Перестань... ты каждый раз заставляешь меня краснеть."
                        : "П-правда? Спасибо... приятно слышать такое.";
                this.spawnHeartParticles();
                break;
            case 4: // О мечтах
                gain = Math.max(6, Math.round(32 * dim));
                cdTicks = 3000; // 2.5 min
                expr = EXPR_SHY;
                mood = 2;
                reply = tier >= 5
                        ? "Моя главная мечта — чтобы мы всегда возвращались домой вместе."
                        : "Я бы хотела построить уютный домик и встречать там закаты.";
                break;
            default: // О чувствах
                gain = Math.max(8, Math.round((tier >= 5 ? 48 : 36) * dim));
                cdTicks = 3600; // 3 min
                expr = EXPR_SHY;
                mood = 2;
                if (tier >= 6) {
                    reply = "Я правда очень тебя люблю... спасибо, что всегда рядом.";
                    this.spawnHeartParticles();
                } else if (tier >= 4) {
                    reply = "Мне кажется... ты значишь для меня гораздо больше, чем просто друг.";
                    this.spawnHeartParticles();
                } else {
                    reply = "С тобой мне намного спокойнее, чем в одиночестве.";
                }
                break;
        }

        if (getVariantId() != 0) {
            reply = getTopicReply(topicIdx, tier);
        }
        if (wasUpset) {
            reply = "Я немного обиделась, что тебя долго не было... но рада снова слышать тебя.";
        }
        addRelationshipPoints(gain);
        this.dataTracker.set(cdKey(topicIdx), cdTicks);
        this.dataTracker.set(MOOD, mood);
        this.dataTracker.set(LAST_REPLY, reply);
        this.setTemporaryExpression(expr, 75);
        this.getLookControl().lookAt(player, 30.0F, 30.0F);
    }

    protected String getTopicReply(int topicId, int tier) {
        return this.dataTracker.get(LAST_REPLY);
    }

    public void triggerGreet(int ticks) {
        this.dataTracker.set(GREET_TICKS, ticks);
        this.greetCooldown = 700 + this.random.nextInt(400);
    }

    public void setTemporaryExpression(int expr, int ticks) {
        this.dataTracker.set(EXPRESSION, expr);
        this.expressionTimer = ticks;
    }

    // ------------------------------------------------------------------
    // Item Pickup, Inspection & Tool Auto-Equip
    // ------------------------------------------------------------------

    private void tryPickUpNearbyItem() {
        if (this.getWorld().isClient || this.pickupCooldown > 0) return;
        Box box = this.getBoundingBox().expand(1.5D, 0.9D, 1.5D);
        List<ItemEntity> items = this.getWorld().getEntitiesByClass(
                ItemEntity.class, box, e -> e.isAlive() && !e.cannotPickup() && !e.getStack().isEmpty());
        if (items.isEmpty()) return;

        ItemEntity itemEntity = items.get(0);
        ItemStack stack = itemEntity.getStack();
        boolean isTool = stack.getItem() instanceof ToolItem;

        if (isTool) {
            ItemStack prev = this.getEquippedStack(EquipmentSlot.MAINHAND);
            ItemStack picked = stack.split(1);
            this.equipStack(EquipmentSlot.MAINHAND, picked);
            if (!prev.isEmpty()) {
                ItemStack rem = this.yukiInventory.addStack(prev);
                if (!rem.isEmpty()) this.dropStack(rem);
            }
            this.dataTracker.set(INSPECT_STACK, ItemStack.EMPTY);
            this.dataTracker.set(INSPECT_TICKS, 45);
            this.setTemporaryExpression(EXPR_HAPPY, 55);
            this.playSound(SoundEvents.ENTITY_ITEM_PICKUP, 0.5F, 1.2F);
            if (stack.isEmpty()) itemEntity.discard();
            this.pickupCooldown = 14;
            return;
        }

        // Non-tool: store safely into Yuki's inventory and hold a visual copy while inspecting!
        ItemStack visualCopy = stack.copy();
        visualCopy.setCount(1);
        ItemStack remainder = this.yukiInventory.addStack(stack.copy());
        int taken = stack.getCount() - remainder.getCount();
        if (taken > 0) {
            if (remainder.isEmpty()) {
                itemEntity.discard();
            } else {
                itemEntity.setStack(remainder);
            }
            this.dataTracker.set(INSPECT_STACK, visualCopy);
            this.dataTracker.set(INSPECT_TICKS, 45);
            this.setTemporaryExpression(EXPR_HAPPY, 50);
            this.playSound(SoundEvents.ENTITY_ITEM_PICKUP, 0.45F, 1.15F);
            if (isGathering()) {
                this.dataTracker.set(GATHER_COUNT, getGatherCount() + taken);
            }
            this.pickupCooldown = 14;
        }
    }

    private void equipBestToolFor(int gatherType) {
        int bestSlot = -1;
        int bestScore = toolScore(this.getEquippedStack(EquipmentSlot.MAINHAND), gatherType);
        for (int i = 0; i < INVENTORY_SIZE; i++) {
            int s = toolScore(this.yukiInventory.getStack(i), gatherType);
            if (s > bestScore) {
                bestScore = s;
                bestSlot = i;
            }
        }
        if (bestSlot >= 0) {
            ItemStack prev = this.getEquippedStack(EquipmentSlot.MAINHAND);
            this.equipStack(EquipmentSlot.MAINHAND, this.yukiInventory.getStack(bestSlot).copy());
            this.yukiInventory.setStack(bestSlot, prev);
        }
    }

    private static int toolScore(ItemStack stack, int gatherType) {
        if (stack.isEmpty()) return 0;
        if (gatherType == GATHER_WOOD && stack.getItem() instanceof AxeItem t) return 10 + t.getMaterial().getMiningLevel();
        if ((gatherType == GATHER_STONE || gatherType == GATHER_ORE) && stack.getItem() instanceof PickaxeItem t) return 10 + t.getMaterial().getMiningLevel();
        if (gatherType == GATHER_FOOD && (stack.getItem() instanceof HoeItem || stack.getItem() instanceof SwordItem)) return 6;
        if (stack.getItem() instanceof ShovelItem) return 2;
        return 0;
    }

    // ------------------------------------------------------------------
    // Main Tick Loop
    // ------------------------------------------------------------------

    @Override
    public void tick() {
        super.tick();

        if (this.getWorld().isClient) {
            boolean nowGathering = this.isGathering();
            if (this.clientWasGathering && !nowGathering) {
                this.clearSwingState();
            }
            this.clientWasGathering = nowGathering;
            if (!nowGathering && this.getTarget() == null && !this.handSwinging && this.handSwingProgress > 0.0F) {
                this.clearSwingState();
            }

            if (this.blinkTimer > 0) {
                this.blinkTimer--;
                this.blinkPhase = 0;
            } else {
                int elapsed = -this.blinkTimer;
                if (elapsed == 0 || elapsed == 4) {
                    this.blinkPhase = 1;
                } else if (elapsed <= 3) {
                    this.blinkPhase = 2;
                } else {
                    this.blinkPhase = 0;
                    this.blinkTimer = 50 + this.random.nextInt(70);
                }
                if (this.blinkPhase != 0) this.blinkTimer--;
            }
            return;
        }

        // Server timers
        if (this.pickupCooldown > 0) this.pickupCooldown--;
        if (this.hugCooldown > 0) this.hugCooldown--;
        if (this.headpatCooldown > 0) this.headpatCooldown--;
        if (this.spankCooldown > 0) this.spankCooldown--;
        if (this.squeezeCooldown > 0) this.squeezeCooldown--;
        if (this.thighStrokeCooldown > 0) this.thighStrokeCooldown--;
        if (this.greetCooldown > 0) this.greetCooldown--;

        for (int i = 0; i < 6; i++) {
            TrackedData<Integer> k = cdKey(i);
            int v = this.dataTracker.get(k);
            if (v > 0) this.dataTracker.set(k, v - 1);
        }

        int it = this.dataTracker.get(INSPECT_TICKS);
        if (it > 0) {
            this.dataTracker.set(INSPECT_TICKS, it - 1);
            if (it == 1) this.dataTracker.set(INSPECT_STACK, ItemStack.EMPTY);
        }

        int ht = this.dataTracker.get(HUG_TICKS);
        if (ht > 0 && this.dataTracker.get(INTERACT_MODE) != INTERACT_HUG) {
            this.dataTracker.set(HUG_TICKS, ht - 1);
        }

        int im = this.dataTracker.get(INTERACT_MODE);
        int itk = this.dataTracker.get(INTERACT_TICKS);
        if (im != INTERACT_NONE && itk > 0) {
            UUID pid = getInteractPlayerUuid();
            PlayerEntity actor = pid != null ? this.getWorld().getPlayerByUuid(pid) : null;
            if (actor == null || !actor.isAlive() || actor.isSneaking() || this.squaredDistanceTo(actor) > 20.0D) {
                clearInteraction();
            } else {
                this.navigation.stop();
                double adx = actor.getX() - this.getX();
                double adz = actor.getZ() - this.getZ();
                // Freeze player horizontal/jump velocity AND body rotation for ALL 4 interactions (head stays free!)
                Vec3d pv = actor.getVelocity();
                if (Math.abs(pv.x) > 0.004D || Math.abs(pv.z) > 0.004D || pv.y > 0.05D) {
                    actor.setVelocity(0.0D, Math.min(0.0D, pv.y), 0.0D);
                    actor.velocityModified = true;
                }
                float lockYaw = computeInteractionBodyYaw(actor, this);
                actor.setBodyYaw(lockYaw);
                actor.prevBodyYaw = lockYaw;

                // Keep exact saved interaction distance strictly locked every tick (no drift/pushback)
                double curDist = Math.hypot(adx, adz);
                double wantDist = getInteractTargetDist(im);
                if (curDist > 0.04D && Math.abs(curDist - wantDist) > 0.025D) {
                    double lockX = actor.getX() - (adx / curDist) * wantDist;
                    double lockZ = actor.getZ() - (adz / curDist) * wantDist;
                    this.refreshPositionAndAngles(lockX, this.getY(), lockZ, this.getYaw(), this.getPitch());
                    adx = actor.getX() - this.getX();
                    adz = actor.getZ() - this.getZ();
                }

                // Keep looping smoothly until player presses Shift!
                int nextItk = (itk >= 100000) ? 1 : (itk + 1);
                if (im == INTERACT_HUG) {
                    faceYawTowards(adx, adz);
                    this.dataTracker.set(HUG_TICKS, nextItk);
                    this.setTemporaryExpression(EXPR_SHY, 45);
                    if (itk % 44 == 22 && this.getWorld() instanceof ServerWorld sw) {
                        sw.spawnParticles(ParticleTypes.HEART, this.getX(), this.getY() + 1.68D, this.getZ(), 1, 0.16D, 0.08D, 0.16D, 0.01D);
                    }
                } else if (im == INTERACT_HEADPAT) {
                    faceYawTowards(adx, adz);
                    this.setTemporaryExpression(EXPR_HAPPY, 45);
                    if (itk % 38 == 18 && this.getWorld() instanceof ServerWorld sw) {
                        sw.spawnParticles(ParticleTypes.HEART, this.getX(), this.getY() + 1.85D, this.getZ(), 1, 0.14D, 0.08D, 0.14D, 0.01D);
                    }
                } else if (im == INTERACT_SPANK) {
                    faceYawTowards(-adx, -adz);
                    this.setTemporaryExpression(EXPR_SHY, 45);
                    int phase = (itk - 1) % 36;
                    if (phase == 12) {
                        this.getWorld().playSound(null, this.getBlockPos(),
                                SoundEvents.BLOCK_WOOL_HIT, SoundCategory.PLAYERS, 0.72F, 1.32F + this.random.nextFloat() * 0.12F);
                        this.addVelocity(0.0D, 0.12D, 0.0D);
                        this.velocityModified = true;
                        if (this.getWorld() instanceof ServerWorld sw) {
                            sw.spawnParticles(ParticleTypes.HEART, this.getX(), this.getY() + 1.1D, this.getZ(), 1, 0.18D, 0.12D, 0.18D, 0.02D);
                        }
                    }
                } else if (im == INTERACT_SQUEEZE) {
                    faceYawTowards(adx, adz);
                    // Shy blushing only — no laughing, no musical note particles
                    this.setTemporaryExpression(EXPR_SHY, 45);
                    if (itk % 42 == 20 && this.getWorld() instanceof ServerWorld sw) {
                        sw.spawnParticles(ParticleTypes.HEART, this.getX(), this.getY() + 1.66D, this.getZ(), 1, 0.14D, 0.06D, 0.14D, 0.01D);
                    }
                } else if (im == INTERACT_THIGH_STROKE) {
                    faceYawTowards(adx, adz);
                    this.setTemporaryExpression(EXPR_SHY, 45);
                    // Soft heart particles synced with the tender linger right beneath her skirt edge (64-tick cycle)
                    int sp = (itk - 1) % 64;
                    if ((sp == 28 || sp == 36) && this.getWorld() instanceof ServerWorld sw) {
                        sw.spawnParticles(ParticleTypes.HEART, this.getX(), this.getY() + 1.56D, this.getZ(), 1, 0.16D, 0.08D, 0.16D, 0.01D);
                    }
                }
                this.dataTracker.set(INTERACT_TICKS, nextItk);
            }
        } else if (im != INTERACT_NONE && itk <= 0) {
            clearInteraction();
        }

        if (this.pendingInteractMode != INTERACT_NONE && this.pendingInteractTicks > 0) {
            this.pendingInteractTicks--;
            PlayerEntity actor = this.pendingInteractPlayer != null
                    ? this.getWorld().getPlayerByUuid(this.pendingInteractPlayer)
                    : (this.getOwner() instanceof PlayerEntity p ? p : null);
            if (actor != null && actor.isAlive()) {
                double needDistSq = (this.pendingInteractMode == INTERACT_HUG || this.pendingInteractMode == INTERACT_SQUEEZE || this.pendingInteractMode == INTERACT_THIGH_STROKE) ? 2.6D : 2.9D;
                if (this.squaredDistanceTo(actor) <= needDistSq) {
                    startInteractionNow(actor, this.pendingInteractMode);
                } else if (this.pendingInteractTicks % 10 == 0) {
                    this.getNavigation().startMovingTo(actor, 0.92D);
                }
            } else {
                this.pendingInteractMode = INTERACT_NONE;
                this.pendingInteractTicks = 0;
                this.pendingInteractPlayer = null;
                this.hugPendingTicks = 0;
            }
        } else if (this.hugPendingTicks > 0) {
            this.hugPendingTicks = 0;
        }

        // Daily talk diminishing-returns reset
        this.dailyResetTimer--;
        if (this.dailyResetTimer <= 0) {
            this.dailyResetTimer = 24000;
            this.dailyTalkCount = 0;
        }

        // Time together + neglect decay
        LivingEntity owner = this.getOwner();
        if (owner instanceof PlayerEntity && this.squaredDistanceTo(owner) <= 144.0D) {
            this.togetherSubTicks++;
            if (this.togetherSubTicks >= 1200) { // every 1 real minute
                this.togetherSubTicks = 0;
                this.dataTracker.set(TOGETHER_MINUTES, this.dataTracker.get(TOGETHER_MINUTES) + 1);
                if (this.neglectTicks < 24000) {
                    addRelationshipPoints(1); // slow, steady bonding over real time together!
                }
            }
        }
        this.neglectTicks++;
        if (this.neglectTicks > 48000) { // 2 Minecraft days without attention
            this.dataTracker.set(MOOD, 4); // расстроена
            if (this.neglectTicks % 2400 == 0) {
                addRelationshipPoints(-3);
            }
        } else if (this.neglectTicks > 24000 && this.dataTracker.get(MOOD) != 4) {
            this.dataTracker.set(MOOD, 3); // скучает
        }

        // Autonomous dropped item pickup & inspect
        tryPickUpNearbyItem();

        // Periodic custom advancement checks (armor set & relationship tiers)
        if (this.age % 20 == 0 && owner instanceof ServerPlayerEntity sp) {
            YukiAdvancements.grant(sp, "root");
            if (this.isTamed()) {
                YukiAdvancements.grant(sp, "first_meeting");
            }
            if (!this.getEquippedStack(EquipmentSlot.HEAD).isEmpty()
                    && !this.getEquippedStack(EquipmentSlot.CHEST).isEmpty()
                    && !this.getEquippedStack(EquipmentSlot.LEGS).isEmpty()
                    && !this.getEquippedStack(EquipmentSlot.FEET).isEmpty()) {
                YukiAdvancements.grant(sp, "dressed_up");
            }
            int relTier = getRelationshipTier();
            if (relTier >= 4) YukiAdvancements.grant(sp, "true_friends");
            if (relTier >= 7) YukiAdvancements.grant(sp, "in_love");
        }

        // Greeting wave: ONLY on first spawn OR after a long absence (>= 12000 ticks = 10 min)
        int tt = this.dataTracker.get(TALK_TICKS);
        if (tt > 0) {
            if (this.getTarget() != null || this.isTouchingWater() || this.isSleepingInBed()) this.dataTracker.set(TALK_TICKS, 0);
            else this.dataTracker.set(TALK_TICKS, tt - 1);
        }
        if (this.chatCooldown > 0) this.chatCooldown--;

        int gt = this.dataTracker.get(GREET_TICKS);
        if (gt > 0) {
            if (this.getTarget() != null || this.isTouchingWater() || this.isSleepingInBed()) this.dataTracker.set(GREET_TICKS, 0);
            else this.dataTracker.set(GREET_TICKS, gt - 1);
        }
        long worldTime = this.getWorld().getTime();
        PlayerEntity nearGreet = this.getWorld().getClosestPlayer(this.getX(), this.getY(), this.getZ(), 10.0D, false);
        if (this.getTarget() == null && !this.isTouchingWater() && !this.isSleepingInBed()
                && this.greetCooldown == 0 && this.dataTracker.get(HUG_TICKS) == 0 && nearGreet != null) {
            if (!this.greetedOnSpawn && this.age >= 10) {
                this.greetedOnSpawn = true;
                this.lastSeenPlayerTime = worldTime;
                this.greetCooldown = 600;
                this.getLookControl().lookAt(nearGreet, 30.0F, 30.0F);
                this.triggerGreet(44);
                this.setTemporaryExpression(EXPR_HAPPY, 55);
            } else if (this.greetedOnSpawn && this.lastSeenPlayerTime >= 0L
                    && (worldTime - this.lastSeenPlayerTime) >= 12000L) {
                this.lastSeenPlayerTime = worldTime;
                this.greetCooldown = 600;
                this.getLookControl().lookAt(nearGreet, 30.0F, 30.0F);
                this.triggerGreet(44);
                this.setTemporaryExpression(EXPR_HAPPY, 55);
            }
        }
        if (this.getWorld().getClosestPlayer(this.getX(), this.getY(), this.getZ(), 24.0D, false) != null) {
            this.lastSeenPlayerTime = worldTime;
        }

        // Expressions
        if (this.dataTracker.get(BED_MODE) != BED_NONE) {
            this.dataTracker.set(EXPRESSION, EXPR_SLEEPY);
        } else if (this.expressionTimer > 0) {
            this.expressionTimer--;
            if (this.expressionTimer == 0) this.dataTracker.set(EXPRESSION, EXPR_IDLE);
        } else if (this.getTarget() != null && this.getTarget().isAlive()) {
            this.dataTracker.set(EXPRESSION, EXPR_COMBAT);
        } else if (this.isVisuallySitting() && this.getWorld().isNight()) {
            this.dataTracker.set(EXPRESSION, EXPR_SLEEPY);
        } else if (isUpset()) {
            this.dataTracker.set(EXPRESSION, EXPR_SLEEPY);
        } else {
            this.dataTracker.set(EXPRESSION, EXPR_IDLE);
        }
    }

    @Override
    public boolean damage(DamageSource source, float amount) {
        boolean hurt = super.damage(source, amount);
        if (hurt && !this.getWorld().isClient) {
            this.wakeUpFromBed();
            this.setAmbientSitting(false);
            this.dataTracker.set(GREET_TICKS, 0);
            this.clearInteraction();
            this.setTemporaryExpression(EXPR_HURT, 20);
        }
        return hurt;
    }

    @Override
    protected void dropInventory() {
        super.dropInventory();
        for (int i = 0; i < INVENTORY_SIZE; i++) {
            ItemStack s = this.yukiInventory.getStack(i);
            if (!s.isEmpty()) {
                this.dropStack(s);
                this.yukiInventory.setStack(i, ItemStack.EMPTY);
            }
        }
    }

    // ------------------------------------------------------------------
    // Interactions: Right-click opens Yuki's menu!
    // ------------------------------------------------------------------

    @Override
    public ActionResult interactMob(PlayerEntity player, Hand hand) {
        ItemStack stack = player.getStackInHand(hand);

        if (this.getWorld().isClient) {
            return ActionResult.SUCCESS;
        }

        this.neglectTicks = 0;
        if (this.dataTracker.get(MOOD) >= 3) {
            this.dataTracker.set(MOOD, 0);
        }

        // Shift + Right-click empty hand: quick toggle stockings
        if (player.isSneaking() && stack.isEmpty()) {
            boolean next = !this.areStockingsOn();
            this.setStockingsOn(next);
            this.setTemporaryExpression(EXPR_SHY, 45);
            player.sendMessage(Text.translatable(
                    next ? "message.yukicompanion.stockings_on" : "message.yukicompanion.stockings_off"
            ), true);
            return ActionResult.SUCCESS;
        }

        // Favorite gift check (distinct per character: Yuki, Sarah, Hana & Luna each have unique preferences!)
        if (isFavoriteGift(stack.getItem()) || stack.isIn(ItemTags.FLOWERS)) {
            boolean fav = isFavoriteGift(stack.getItem());
            if (!player.getAbilities().creativeMode) stack.decrement(1);
            if (!this.isTamed()) {
                this.setOwner(player);
                this.setActionMode(ACTION_FOLLOW);
                this.triggerGreet(42);
                addRelationshipPoints(fav ? 30 : 20);
                player.sendMessage(Text.literal(getCompanionName() + " счастливо улыбается и решает идти за тобой!"), true);
            } else {
                addRelationshipPoints(fav ? 24 : 15);
                this.dataTracker.set(MOOD, fav ? 1 : 2);
                this.dataTracker.set(LAST_REPLY, fav
                        ? (getVariantId() == 1 ? "Вау, это же моя любимая вещь! Спасибо огромное!"
                           : getVariantId() == 2 ? "Ура-а! Ты запомнил, что я обожаю! Спасибочки!"
                           : getVariantId() == 3 ? "Редкий и прекрасный подарок... я буду беречь его."
                           : "Спасибо... мне очень нравится такой подарок.")
                        : "Спасибо за цветок... он очень красивый.");
                player.sendMessage(Text.literal(getCompanionName() + (fav ? " в восторге от подарка!" : " благодарит за цветок.")), true);
            }
            this.setTemporaryExpression(fav ? EXPR_HAPPY : EXPR_SHY, 75);
            this.spawnHeartParticles();
            if (player instanceof ServerPlayerEntity sp) {
                YukiAdvancements.grant(sp, "root");
                YukiAdvancements.grant(sp, "first_gift");
            }
            return ActionResult.SUCCESS;
        }

        if (isDislikedGift(stack.getItem()) && !stack.isEmpty()) {
            this.setTemporaryExpression(EXPR_HURT, 45);
            this.dataTracker.set(LAST_REPLY, getVariantId() == 1 ? "Фуу... я такое не люблю!"
                    : getVariantId() == 2 ? "Ой, фу, убери это скорее!"
                    : getVariantId() == 3 ? "Это недостойно нашего внимания..."
                    : "Извини... мне это не нравится.");
            player.sendMessage(Text.literal(getCompanionName() + " недовольно качает головой."), true);
            return ActionResult.SUCCESS;
        }

        // Food heals Yuki when injured
        if (stack.isFood() && this.getHealth() < this.getMaxHealth()) {
            float heal = stack.getItem().getFoodComponent() != null
                    ? stack.getItem().getFoodComponent().getHunger() * 2.0F : 4.0F;
            this.heal(heal);
            if (!player.getAbilities().creativeMode) stack.decrement(1);
            addRelationshipPoints(8);
            this.setTemporaryExpression(EXPR_HAPPY, 70);
            this.spawnHeartParticles();
            if (player instanceof ServerPlayerEntity sp) {
                YukiAdvancements.grant(sp, "root");
                YukiAdvancements.grant(sp, "first_gift");
            }
            player.sendMessage(Text.translatable("message.yukicompanion.healed"), true);
            return ActionResult.SUCCESS;
        }

        // Plain Right-click always opens the Yuki companion menu!
        if (!this.isTamed()) {
            this.setOwner(player);
        }
        player.openHandledScreen(this);
        return ActionResult.SUCCESS;
    }

    private void spawnHeartParticles() {
        if (this.getWorld() instanceof ServerWorld serverWorld) {
            serverWorld.spawnParticles(ParticleTypes.HEART,
                    this.getX(), this.getY() + 1.65D, this.getZ(),
                    5, 0.35D, 0.25D, 0.35D, 0.02D);
        }
    }

    // ------------------------------------------------------------------
    // NBT Persistence
    // ------------------------------------------------------------------

    @Override
    public void writeCustomDataToNbt(NbtCompound nbt) {
        super.writeCustomDataToNbt(nbt);
        nbt.putInt("YukiExpression", this.getExpression());
        nbt.putBoolean("YukiStockingsOn", this.areStockingsOn());
        nbt.putInt("YukiActionMode", this.getActionMode());
        nbt.putInt("YukiRelPoints", this.getRelationshipPoints());
        nbt.putInt("YukiTogetherMin", this.dataTracker.get(TOGETHER_MINUTES));
        nbt.putInt("YukiNeglect", this.neglectTicks);
        nbt.putInt("YukiMood", this.dataTracker.get(MOOD));
        nbt.putString("YukiLastReply", this.dataTracker.get(LAST_REPLY));
        nbt.putBoolean("YukiGreetedOnSpawn", this.greetedOnSpawn);
        nbt.putLong("YukiLastSeenPlayerTime", this.lastSeenPlayerTime);
        nbt.putBoolean("HasHome", this.hasHome);
        if (this.hasHome) {
            nbt.putInt("HomeMinX", this.homeMinX);
            nbt.putInt("HomeMinY", this.homeMinY);
            nbt.putInt("HomeMinZ", this.homeMinZ);
            nbt.putInt("HomeMaxX", this.homeMaxX);
            nbt.putInt("HomeMaxY", this.homeMaxY);
            nbt.putInt("HomeMaxZ", this.homeMaxZ);
        }
        for (int s = 0; s < 7; s++) {
            nbt.putInt("OutfitSlot" + s, getWardrobeSlot(s));
        }

        NbtList list = new NbtList();
        for (int i = 0; i < INVENTORY_SIZE; i++) {
            ItemStack s = this.yukiInventory.getStack(i);
            if (!s.isEmpty()) {
                NbtCompound c = new NbtCompound();
                c.putByte("Slot", (byte) i);
                s.writeNbt(c);
                list.add(c);
            }
        }
        nbt.put("YukiInventory", list);
    }

    @Override
    public void readCustomDataFromNbt(NbtCompound nbt) {
        super.readCustomDataFromNbt(nbt);
        if (nbt.contains("YukiExpression")) this.dataTracker.set(EXPRESSION, nbt.getInt("YukiExpression"));
        if (nbt.contains("YukiStockingsOn")) this.dataTracker.set(STOCKINGS_ON, nbt.getBoolean("YukiStockingsOn"));
        if (nbt.contains("YukiActionMode")) this.dataTracker.set(ACTION_MODE, nbt.getInt("YukiActionMode"));
        if (nbt.contains("YukiRelPoints")) this.dataTracker.set(REL_POINTS, nbt.getInt("YukiRelPoints"));
        if (nbt.contains("YukiTogetherMin")) this.dataTracker.set(TOGETHER_MINUTES, nbt.getInt("YukiTogetherMin"));
        if (nbt.contains("YukiNeglect")) this.neglectTicks = nbt.getInt("YukiNeglect");
        if (nbt.contains("YukiMood")) this.dataTracker.set(MOOD, nbt.getInt("YukiMood"));
        if (nbt.contains("YukiLastReply")) this.dataTracker.set(LAST_REPLY, nbt.getString("YukiLastReply"));
        if (nbt.contains("YukiGreetedOnSpawn")) this.greetedOnSpawn = nbt.getBoolean("YukiGreetedOnSpawn");
        if (nbt.contains("YukiLastSeenPlayerTime")) this.lastSeenPlayerTime = nbt.getLong("YukiLastSeenPlayerTime");
        if (nbt.contains("HasHome")) {
            this.hasHome = nbt.getBoolean("HasHome");
            this.homeMinX = nbt.getInt("HomeMinX");
            this.homeMinY = nbt.getInt("HomeMinY");
            this.homeMinZ = nbt.getInt("HomeMinZ");
            this.homeMaxX = nbt.getInt("HomeMaxX");
            this.homeMaxY = nbt.getInt("HomeMaxY");
            this.homeMaxZ = nbt.getInt("HomeMaxZ");
        }
        for (int s = 0; s < 7; s++) {
            if (nbt.contains("OutfitSlot" + s)) {
                setWardrobeSlot(s, nbt.getInt("OutfitSlot" + s));
            }
        }

        if (nbt.contains("YukiInventory", NbtElement.LIST_TYPE)) {
            this.yukiInventory.clear();
            NbtList list = nbt.getList("YukiInventory", NbtElement.COMPOUND_TYPE);
            for (int i = 0; i < list.size(); i++) {
                NbtCompound c = list.getCompound(i);
                int slot = c.getByte("Slot") & 255;
                if (slot < INVENTORY_SIZE) {
                    this.yukiInventory.setStack(slot, ItemStack.fromNbt(c));
                }
            }
        }
    }

    @Nullable
    @Override
    public PassiveEntity createChild(ServerWorld world, PassiveEntity entity) {
        return null;
    }

    @Override
    public EntityView method_48926() {
        return this.getWorld();
    }

    // ------------------------------------------------------------------
    // AI Goals
    // ------------------------------------------------------------------

    private static final class YukiFollowOwnerGoal extends Goal {
        private final YukiEntity yuki;
        private int recalcTicks = 0;

        YukiFollowOwnerGoal(YukiEntity yuki) {
            this.yuki = yuki;
            this.setControls(EnumSet.of(Control.MOVE, Control.LOOK));
        }

        @Override
        public boolean canStart() {
            if (!yuki.isTamed() || yuki.isGathering() || yuki.getActionMode() != ACTION_FOLLOW
                    || yuki.isInSittingPose() || yuki.isSleepingInBed()
                    || yuki.getHugTicks() > 0 || yuki.getInteractMode() != INTERACT_NONE || yuki.hugPendingTicks > 0) {
                return false;
            }
            LivingEntity owner = yuki.getOwner();
            return owner != null && !owner.isSpectator() && yuki.squaredDistanceTo(owner) >= 16.0D;
        }

        @Override
        public boolean shouldContinue() {
            if (!yuki.isTamed() || yuki.isGathering() || yuki.getActionMode() != ACTION_FOLLOW
                    || yuki.isInSittingPose() || yuki.isSleepingInBed()
                    || yuki.getHugTicks() > 0 || yuki.getInteractMode() != INTERACT_NONE) {
                return false;
            }
            LivingEntity owner = yuki.getOwner();
            return owner != null && !owner.isSpectator() && yuki.squaredDistanceTo(owner) >= 4.0D;
        }

        @Override
        public void start() {
            this.recalcTicks = 0;
        }

        @Override
        public void tick() {
            LivingEntity owner = yuki.getOwner();
            if (owner == null) return;
            yuki.getLookControl().lookAt(owner, 15.0F, 30.0F);
            if (--recalcTicks <= 0) {
                recalcTicks = 12;
                double distSq = yuki.squaredDistanceTo(owner);
                if (distSq >= 256.0D) {
                    yuki.requestTeleport(owner.getX() + 1.0D, owner.getY(), owner.getZ() + 1.0D);
                } else {
                    yuki.getNavigation().startMovingTo(owner, 0.95D);
                }
            }
        }

        @Override
        public void stop() {
            yuki.getNavigation().stop();
        }
    }

    private static final class CompanionChatGoal extends Goal {
        private final YukiEntity yuki;
        @Nullable
        private YukiEntity partner;
        private int chatTicks = 0;
        private int maxChatTicks = 110;
        private boolean chatting = false;

        CompanionChatGoal(YukiEntity yuki) {
            this.yuki = yuki;
            this.setControls(EnumSet.of(Control.MOVE, Control.LOOK));
        }

        @Override
        public boolean canStart() {
            if (yuki.chatCooldown > 0 || yuki.getTalkTicks() > 0 || yuki.isInSittingPose() || yuki.isAmbientSitting()
                    || yuki.isSleepingInBed() || yuki.isGathering() || yuki.getTarget() != null
                    || yuki.isTouchingWater() || yuki.getHugTicks() > 0 || yuki.getInteractMode() != INTERACT_NONE || yuki.hugPendingTicks > 0) {
                return false;
            }
            if (yuki.getRandom().nextInt(90) != 0) return false;
            List<YukiEntity> sisters = yuki.getWorld().getEntitiesByClass(
                    YukiEntity.class,
                    yuki.getBoundingBox().expand(14.0D, 3.0D, 14.0D),
                    other -> other != yuki && other.isAlive() && other.getTarget() == null
                            && !other.isSleepingInBed() && !other.isGathering() && !other.isTouchingWater()
                            && other.getTalkTicks() == 0 && other.chatCooldown == 0 && other.getHugTicks() == 0
            );
            if (sisters.isEmpty()) return false;
            YukiEntity best = sisters.get(0);
            double bestD = yuki.squaredDistanceTo(best);
            for (YukiEntity s : sisters) {
                double d = yuki.squaredDistanceTo(s);
                if (d < bestD) { bestD = d; best = s; }
            }
            this.partner = best;
            return true;
        }

        @Override
        public void start() {
            chatting = false;
            chatTicks = 0;
            maxChatTicks = 90 + yuki.getRandom().nextInt(50);
            yuki.chatPartner = partner;
        }

        @Override
        public boolean shouldContinue() {
            return partner != null && partner.isAlive() && yuki.getTarget() == null
                    && !yuki.isSleepingInBed() && !partner.isSleepingInBed() && !yuki.isInSittingPose()
                    && !yuki.isGathering() && !yuki.isTouchingWater() && chatTicks < (chatting ? maxChatTicks : 160);
        }

        @Override
        public void tick() {
            if (partner == null) return;
            double distSq = yuki.squaredDistanceTo(partner);
            if (!chatting) {
                chatTicks++;
                if (distSq > 3.6D) {
                    yuki.getNavigation().startMovingTo(partner, 0.85D);
                    return;
                }
                chatting = true;
                chatTicks = 0;
                yuki.getNavigation().stop();
                partner.getNavigation().stop();
                yuki.setTalkTicks(maxChatTicks);
                partner.setTalkTicks(maxChatTicks);
                yuki.setTemporaryExpression(EXPR_HAPPY, maxChatTicks);
                partner.setTemporaryExpression(yuki.getRandom().nextBoolean() ? EXPR_HAPPY : EXPR_SHY, maxChatTicks);
            } else {
                chatTicks++;
                yuki.getLookControl().lookAt(partner, 30.0F, 30.0F);
                partner.getLookControl().lookAt(yuki, 30.0F, 30.0F);
                if (chatTicks % 32 == 16 && yuki.getWorld() instanceof ServerWorld sw) {
                    sw.spawnParticles(ParticleTypes.NOTE, yuki.getX(), yuki.getY() + 1.85D, yuki.getZ(), 1, 0.15D, 0.1D, 0.15D, 0.0D);
                }
            }
        }

        @Override
        public void stop() {
            yuki.setTalkTicks(0);
            yuki.chatCooldown = 560 + yuki.getRandom().nextInt(540);
            if (partner != null) {
                partner.setTalkTicks(0);
                partner.chatCooldown = 560 + partner.getRandom().nextInt(540);
            }
            yuki.chatPartner = null;
            partner = null;
            chatting = false;
        }
    }

    private static final class YukiWanderGoal extends WanderAroundGoal {
        private final YukiEntity yuki;

        YukiWanderGoal(YukiEntity yuki) {
            super(yuki, 0.72D, 40);
            this.yuki = yuki;
        }

        @Override
        public boolean canStart() {
            if (yuki.getActionMode() == ACTION_STAY || yuki.isInSittingPose() || yuki.isAmbientSitting()
                    || yuki.isSleepingInBed() || yuki.isGathering() || yuki.getTalkTicks() > 0
                    || yuki.getHugTicks() > 0 || yuki.getInteractMode() != INTERACT_NONE || yuki.hugPendingTicks > 0) {
                return false;
            }
            if (yuki.hasHome() && !yuki.isInsideHome(yuki.getBlockPos()) && yuki.getRandom().nextInt(12) == 0) {
                BlockPos c = yuki.getHomeCenter();
                if (yuki.squaredDistanceTo(c.getX() + 0.5, c.getY(), c.getZ() + 0.5) < 400.0D) {
                    this.targetX = c.getX() + 0.5;
                    this.targetY = c.getY();
                    this.targetZ = c.getZ() + 0.5;
                    return true;
                }
            }
            return super.canStart();
        }
    }

    private static final class PickUpDroppedItemGoal extends Goal {
        private final YukiEntity yuki;
        @Nullable
        private ItemEntity targetItem;

        PickUpDroppedItemGoal(YukiEntity yuki) {
            this.yuki = yuki;
            this.setControls(EnumSet.of(Control.MOVE, Control.LOOK));
        }

        @Override
        public boolean canStart() {
            if (yuki.isInSittingPose() || yuki.isSleepingInBed() || yuki.getActionMode() == ACTION_STAY
                    || yuki.getTarget() != null || yuki.getHugTicks() > 0 || yuki.isInventoryFull()) {
                return false;
            }
            Box box = yuki.getBoundingBox().expand(6.0D, 2.5D, 6.0D);
            List<ItemEntity> list = yuki.getWorld().getEntitiesByClass(
                    ItemEntity.class, box, e -> e.isAlive() && !e.cannotPickup() && !e.getStack().isEmpty());
            if (list.isEmpty()) return false;
            targetItem = list.get(0);
            return true;
        }

        @Override
        public boolean shouldContinue() {
            return targetItem != null && targetItem.isAlive()
                    && !yuki.isInSittingPose() && !yuki.isSleepingInBed()
                    && yuki.getActionMode() != ACTION_STAY && !yuki.isInventoryFull();
        }

        @Override
        public void tick() {
            if (targetItem == null) return;
            yuki.getLookControl().lookAt(targetItem, 25.0F, 25.0F);
            yuki.getNavigation().startMovingTo(targetItem, 0.88D);
        }

        @Override
        public void stop() {
            targetItem = null;
        }
    }

    private static final class GatherResourceGoal extends Goal {
        private final YukiEntity yuki;
        @Nullable
        private BlockPos targetPos;
        @Nullable
        private BlockPos standPos;
        @Nullable
        private BlockPos lastWoodPos;
        private int mineTicks = 0;
        private int scanCooldown = 0;
        private int stuckTicks = 0;
        private int recalcNavTicks = 0;
        private final Map<BlockPos, Long> ignoredTargets = new HashMap<>();

        GatherResourceGoal(YukiEntity yuki) {
            this.yuki = yuki;
            this.setControls(EnumSet.of(Control.MOVE, Control.LOOK));
        }

        @Override
        public boolean canStart() {
            return yuki.isGathering() && yuki.getTarget() == null && !yuki.isInSittingPose() && !yuki.isSleepingInBed();
        }

        @Override
        public boolean shouldContinue() {
            return yuki.isGathering() && yuki.getTarget() == null && !yuki.isInSittingPose() && !yuki.isSleepingInBed();
        }

        private boolean matchesBlock(BlockState state, int type) {
            Block b = state.getBlock();
            if (type == GATHER_WOOD) return state.isIn(BlockTags.LOGS);
            if (type == GATHER_STONE) {
                return b == Blocks.STONE || b == Blocks.COBBLESTONE || b == Blocks.DEEPSLATE
                        || b == Blocks.COBBLED_DEEPSLATE || b == Blocks.ANDESITE
                        || b == Blocks.DIORITE || b == Blocks.GRANITE;
            }
            if (type == GATHER_ORE) {
                return state.isIn(BlockTags.COAL_ORES) || state.isIn(BlockTags.IRON_ORES)
                        || state.isIn(BlockTags.COPPER_ORES) || state.isIn(BlockTags.GOLD_ORES)
                        || state.isIn(BlockTags.REDSTONE_ORES) || state.isIn(BlockTags.EMERALD_ORES)
                        || state.isIn(BlockTags.LAPIS_ORES) || state.isIn(BlockTags.DIAMOND_ORES);
            }
            if (type == GATHER_FOOD) {
                if (b instanceof CropBlock crop) return crop.isMature(state);
                if (b instanceof SweetBerryBushBlock) return state.get(SweetBerryBushBlock.AGE) >= 2;
                return b == Blocks.MELON || b == Blocks.PUMPKIN || b == Blocks.HAY_BLOCK;
            }
            return false;
        }

        private boolean isPassable(World world, BlockPos p) {
            return world.getBlockState(p).getCollisionShape(world, p).isEmpty();
        }

        private boolean isWalkableStandSpot(World world, BlockPos p) {
            return isPassable(world, p) && isPassable(world, p.up()) && !isPassable(world, p.down());
        }

        /**
         * Ensures stone/ore blocks are actually exposed to air/open space (never buried solid blocks).
         */
        private boolean isExposed(World world, BlockPos p) {
            for (Direction d : Direction.values()) {
                if (isPassable(world, p.offset(d))) {
                    return true;
                }
            }
            return false;
        }

        /**
         * Checks line-of-sight from Yuki's eyes to the target block so she never mines through walls or floors.
         */
        private boolean hasLineOfSight(World world, Vec3d eyePos, BlockPos target) {
            Vec3d center = new Vec3d(target.getX() + 0.5D, target.getY() + 0.5D, target.getZ() + 0.5D);
            BlockHitResult hit = world.raycast(new RaycastContext(
                    eyePos, center, RaycastContext.ShapeType.COLLIDER, RaycastContext.FluidHandling.NONE, yuki));
            return hit.getType() == HitResult.Type.MISS || hit.getBlockPos().equals(target);
        }

        @Nullable
        private BlockPos findStandSpot(World world, BlockPos blockPos, int type) {
            BlockPos best = null;
            double bestDistSq = Double.MAX_VALUE;
            BlockPos.Mutable m = new BlockPos.Mutable();

            if (type == GATHER_WOOD) {
                // For tall trees, stand right next to the trunk base on solid ground
                int baseY = Math.min(blockPos.getY(), yuki.getBlockY());
                for (int dx = -2; dx <= 2; dx++) {
                    for (int dz = -2; dz <= 2; dz++) {
                        if (dx == 0 && dz == 0) continue;
                        for (int dy = -3; dy <= 3; dy++) {
                            m.set(blockPos.getX() + dx, baseY + dy, blockPos.getZ() + dz);
                            if (isWalkableStandSpot(world, m)) {
                                double dSq = yuki.squaredDistanceTo(m.getX() + 0.5D, m.getY(), m.getZ() + 0.5D);
                                // Prefer closer ring next to the trunk so she can reach upper canopy logs
                                double trunkDist = dx * dx + dz * dz;
                                double score = dSq + trunkDist * 2.5D;
                                if (score < bestDistSq) {
                                    bestDistSq = score;
                                    best = m.toImmutable();
                                }
                            }
                        }
                    }
                }
                return best;
            }

            // Stone, ore & food: require a real walkable adjacent standing spot next to the exposed block
            for (int dx = -2; dx <= 2; dx++) {
                for (int dz = -2; dz <= 2; dz++) {
                    if (dx == 0 && dz == 0 && type != GATHER_FOOD) continue;
                    double horizSq = dx * dx + dz * dz;
                    if (horizSq > 5.0D) continue;
                    for (int dy = -2; dy <= 2; dy++) {
                        m.set(blockPos.getX() + dx, blockPos.getY() + dy, blockPos.getZ() + dz);
                        if (m.equals(blockPos) && type != GATHER_FOOD) continue;
                        if (isWalkableStandSpot(world, m)) {
                            // Verify from this standing spot's eye height Yuki can actually see the block
                            if (type == GATHER_STONE || type == GATHER_ORE) {
                                Vec3d testEye = new Vec3d(m.getX() + 0.5D, m.getY() + 1.45D, m.getZ() + 0.5D);
                                double centerDistSq = testEye.squaredDistanceTo(
                                        blockPos.getX() + 0.5D, blockPos.getY() + 0.5D, blockPos.getZ() + 0.5D);
                                if (centerDistSq > 11.5D || !hasLineOfSight(world, testEye, blockPos)) {
                                    continue;
                                }
                            }
                            double dSq = yuki.squaredDistanceTo(m.getX() + 0.5D, m.getY(), m.getZ() + 0.5D);
                            if (dSq < bestDistSq) {
                                bestDistSq = dSq;
                                best = m.toImmutable();
                            }
                        }
                    }
                }
            }
            return best;
        }

        @Nullable
        private BlockPos[] findTargetAndStand(int type) {
            BlockPos origin = yuki.getBlockPos();
            BlockPos.Mutable pos = new BlockPos.Mutable();
            World world = yuki.getWorld();
            long now = world.getTime();
            ignoredTargets.entrySet().removeIf(e -> e.getValue() <= now);

            BlockPos bestBlock = null;
            BlockPos bestStand = null;
            double bestScore = Double.MAX_VALUE;

            int rx = 14;
            int rz = 14;
            int minY = (type == GATHER_WOOD) ? -3 : (type == GATHER_FOOD ? -3 : -4);
            int maxY = (type == GATHER_WOOD) ? 12 : (type == GATHER_FOOD ? 4 : 6);

            for (int dx = -rx; dx <= rx; dx++) {
                for (int dz = -rz; dz <= rz; dz++) {
                    for (int dy = minY; dy <= maxY; dy++) {
                        pos.set(origin.getX() + dx, origin.getY() + dy, origin.getZ() + dz);
                        if (!matchesBlock(world.getBlockState(pos), type)) continue;
                        if (ignoredTargets.containsKey(pos)) continue;

                        if (type == GATHER_STONE || type == GATHER_ORE) {
                            // Never target buried underground stone/ore or the block directly under Yuki's feet
                            if (dx == 0 && dz == 0 && dy < 0) continue;
                            if (!isExposed(world, pos)) continue;
                        }

                        double dSq = dx * dx + dy * dy + dz * dz;
                        double score;
                        if (type == GATHER_WOOD) {
                            // Finish the current tree cleanly bottom-to-top before switching trees
                            if (lastWoodPos != null) {
                                int tx = pos.getX() - lastWoodPos.getX();
                                int tz = pos.getZ() - lastWoodPos.getZ();
                                int tHorizSq = tx * tx + tz * tz;
                                if (tHorizSq <= 4) {
                                    // Strongly prioritize logs from the same tree, lowest Y first
                                    score = tHorizSq * 1.5D + Math.max(-2, pos.getY() - lastWoodPos.getY()) * 2.0D;
                                } else {
                                    score = 1000.0D + dSq + Math.max(0, dy) * 8.0D;
                                }
                            } else {
                                score = (dx * dx + dz * dz) + Math.max(0, dy) * 14.0D;
                            }
                        } else if (type == GATHER_STONE || type == GATHER_ORE) {
                            // Prefer visible wall/surface stone at eye/waist level instead of deep holes
                            double belowPenalty = dy < 0 ? (-dy) * 18.0D : 0.0D;
                            score = dSq + belowPenalty;
                        } else {
                            score = dSq;
                        }

                        if (score >= bestScore) continue;

                        BlockPos immutable = pos.toImmutable();
                        BlockPos stand = findStandSpot(world, immutable, type);
                        if (stand == null) continue;

                        bestScore = score;
                        bestBlock = immutable;
                        bestStand = stand;
                    }
                }
            }
            if (bestBlock == null || bestStand == null) return null;
            return new BlockPos[]{bestBlock, bestStand};
        }

        private void scoopNearbyDrops(BlockPos brokenPos) {
            double minX = brokenPos.getX() - 3.5D;
            double minY = Math.min(brokenPos.getY(), yuki.getBlockY()) - 1.5D;
            double minZ = brokenPos.getZ() - 3.5D;
            double maxX = brokenPos.getX() + 4.5D;
            double maxY = brokenPos.getY() + 3.5D;
            double maxZ = brokenPos.getZ() + 4.5D;
            Box dropBox = new Box(minX, minY, minZ, maxX, maxY, maxZ);
            List<ItemEntity> drops = yuki.getWorld().getEntitiesByClass(
                    ItemEntity.class, dropBox, ItemEntity::isAlive);
            for (ItemEntity d : drops) {
                ItemStack st = d.getStack();
                ItemStack rem = yuki.yukiInventory.addStack(st.copy());
                int added = st.getCount() - rem.getCount();
                if (added > 0) {
                    yuki.dataTracker.set(GATHER_COUNT, yuki.getGatherCount() + added);
                    if (rem.isEmpty()) d.discard();
                    else d.setStack(rem);
                }
            }
        }

        @Override
        public void tick() {
            int type = yuki.getGatherActiveType();
            int targetQty = yuki.getGatherTarget();
            if (yuki.isInventoryFull()) {
                yuki.finishGathering("Инвентарь Юки заполнен! Добыча завершена.");
                return;
            }
            if (targetQty > 0 && yuki.getGatherCount() >= targetQty) {
                yuki.finishGathering("Юки собрала нужное количество (" + yuki.getGatherCount() + " шт.)!");
                return;
            }

            if (targetPos == null || standPos == null || !matchesBlock(yuki.getWorld().getBlockState(targetPos), type)) {
                if (scanCooldown > 0) {
                    scanCooldown--;
                    return;
                }
                BlockPos[] found = findTargetAndStand(type);
                mineTicks = 0;
                stuckTicks = 0;
                recalcNavTicks = 0;
                if (found == null) {
                    lastWoodPos = null;
                    yuki.finishGathering("Юки не нашла поблизости: " + yuki.getGatherTypeName() + ".");
                    return;
                }
                targetPos = found[0];
                standPos = found[1];
                yuki.equipBestToolFor(type);
                scanCooldown = 0;
            }

            double tx = targetPos.getX() + 0.5D;
            double ty = targetPos.getY() + 0.5D;
            double tz = targetPos.getZ() + 0.5D;
            double sx = standPos.getX() + 0.5D;
            double sy = standPos.getY();
            double sz = standPos.getZ() + 0.5D;

            yuki.getLookControl().lookAt(tx, ty, tz, 35.0F, 35.0F);

            boolean inReach;
            if (type == GATHER_WOOD) {
                double hdx = tx - yuki.getX();
                double hdz = tz - yuki.getZ();
                double horizDistSq = hdx * hdx + hdz * hdz;
                double vDist = targetPos.getY() - yuki.getY();
                inReach = horizDistSq <= 10.5D && vDist >= -2.5D && vDist <= 10.5D;
            } else {
                Vec3d eyePos = yuki.getEyePos();
                double eyeDistSq = eyePos.squaredDistanceTo(tx, ty, tz);
                if (type == GATHER_FOOD) {
                    inReach = eyeDistSq <= 10.0D;
                } else {
                    inReach = eyeDistSq <= 12.25D && hasLineOfSight(yuki.getWorld(), eyePos, targetPos);
                }
            }

            if (!inReach) {
                if (--recalcNavTicks <= 0) {
                    recalcNavTicks = 12;
                    yuki.getNavigation().startMovingTo(sx, sy, sz, 0.90D);
                }
                mineTicks = 0;
                stuckTicks++;
                if (stuckTicks > 120) {
                    // Skip temporarily unreachable block and try the next one
                    ignoredTargets.put(targetPos, yuki.getWorld().getTime() + 400L);
                    targetPos = null;
                    standPos = null;
                    stuckTicks = 0;
                    scanCooldown = 2;
                }
                return;
            }

            stuckTicks = 0;
            yuki.getNavigation().stop();
            mineTicks++;
            if (mineTicks % 8 == 1) {
                yuki.swingHand(Hand.MAIN_HAND);
            }
            int breakTime = (type == GATHER_FOOD) ? 10 : (type == GATHER_WOOD ? 16 : 22);
            if (mineTicks >= breakTime) {
                BlockPos broken = targetPos;
                yuki.getWorld().breakBlock(broken, true, yuki);
                if (type == GATHER_WOOD) {
                    lastWoodPos = broken;
                }
                scoopNearbyDrops(broken);
                targetPos = null;
                standPos = null;
                mineTicks = 0;
                scanCooldown = 0;
            }
        }

        @Override
        public void stop() {
            targetPos = null;
            standPos = null;
            lastWoodPos = null;
            mineTicks = 0;
            stuckTicks = 0;
            yuki.clearSwingState();
            yuki.getNavigation().stop();
        }
    }

    private static final class AdmireFlowerGoal extends Goal {
        private final YukiEntity yuki;
        @Nullable
        private BlockPos targetFlower;
        private int cooldown = 120;
        private int admireTicks = 0;

        AdmireFlowerGoal(YukiEntity yuki) {
            this.yuki = yuki;
            this.setControls(EnumSet.of(Control.MOVE, Control.LOOK));
        }

        @Override
        public boolean canStart() {
            if (yuki.isInSittingPose() || yuki.isAmbientSitting() || yuki.isSleepingInBed() || yuki.isGathering()
                    || yuki.getActionMode() == ACTION_STAY || yuki.getTarget() != null || yuki.isTouchingWater()) {
                return false;
            }
            if (cooldown > 0) { cooldown--; return false; }
            BlockPos origin = yuki.getBlockPos();
            BlockPos.Mutable pos = new BlockPos.Mutable();
            World world = yuki.getWorld();
            BlockPos best = null;
            double bestDistSq = Double.MAX_VALUE;
            for (int dx = -6; dx <= 6; dx++) {
                for (int dz = -6; dz <= 6; dz++) {
                    for (int dy = -2; dy <= 2; dy++) {
                        pos.set(origin.getX() + dx, origin.getY() + dy, origin.getZ() + dz);
                        if (world.getBlockState(pos).isIn(BlockTags.FLOWERS)) {
                            double dSq = dx * dx + dy * dy + dz * dz;
                            if (dSq < bestDistSq) { bestDistSq = dSq; best = pos.toImmutable(); }
                        }
                    }
                }
            }
            if (best == null) { cooldown = 160; return false; }
            targetFlower = best;
            return true;
        }

        @Override
        public void start() {
            admireTicks = 0;
            if (targetFlower != null) {
                yuki.getNavigation().startMovingTo(targetFlower.getX() + 0.5D, targetFlower.getY(), targetFlower.getZ() + 0.5D, 0.70D);
            }
        }

        @Override
        public boolean shouldContinue() {
            return targetFlower != null && !yuki.isInSittingPose() && !yuki.isAmbientSitting()
                    && !yuki.isSleepingInBed() && !yuki.isGathering() && yuki.getTarget() == null && admireTicks < 95;
        }

        @Override
        public void tick() {
            if (targetFlower == null) return;
            double fx = targetFlower.getX() + 0.5D;
            double fy = targetFlower.getY() + 0.35D;
            double fz = targetFlower.getZ() + 0.5D;
            yuki.getLookControl().lookAt(fx, fy, fz, 25.0F, 25.0F);
            if (yuki.squaredDistanceTo(fx, targetFlower.getY(), fz) <= 4.5D) {
                if (admireTicks == 0) {
                    yuki.getNavigation().stop();
                    yuki.setTemporaryExpression(yuki.getRandom().nextBoolean() ? EXPR_HAPPY : EXPR_SHY, 85);
                    if (yuki.getWorld() instanceof ServerWorld sw) {
                        sw.spawnParticles(ParticleTypes.HAPPY_VILLAGER, fx, fy + 0.25D, fz, 3, 0.2D, 0.2D, 0.2D, 0.02D);
                    }
                }
                admireTicks++;
            } else if (yuki.getNavigation().isIdle()) {
                admireTicks = 95;
            }
        }

        @Override
        public void stop() {
            targetFlower = null;
            admireTicks = 0;
            cooldown = 360 + yuki.getRandom().nextInt(320);
        }
    }

    private static final class AmbientRestGoal extends Goal {
        private final YukiEntity yuki;
        private int cooldown = 450;
        private int restTicks = 0;
        private int maxRestTicks = 240;

        AmbientRestGoal(YukiEntity yuki) {
            this.yuki = yuki;
            this.setControls(EnumSet.of(Control.MOVE));
        }

        @Override
        public boolean canStart() {
            if (yuki.isTamed() || yuki.isInSittingPose() || yuki.isSleepingInBed() || yuki.isGathering()
                    || yuki.getTarget() != null || yuki.isTouchingWater() || !yuki.isOnGround()) {
                return false;
            }
            if (cooldown > 0) { cooldown--; return false; }
            return yuki.getNavigation().isIdle() && yuki.getRandom().nextInt(3) == 0;
        }

        @Override
        public void start() {
            restTicks = 0;
            maxRestTicks = 200 + yuki.getRandom().nextInt(160);
            yuki.getNavigation().stop();
            yuki.setAmbientSitting(true);
        }

        @Override
        public boolean shouldContinue() {
            return !yuki.isTamed() && !yuki.isInSittingPose() && !yuki.isSleepingInBed() && !yuki.isGathering()
                    && yuki.getTarget() == null && !yuki.isTouchingWater() && restTicks < maxRestTicks;
        }

        @Override
        public void tick() {
            restTicks++;
        }

        @Override
        public void stop() {
            yuki.setAmbientSitting(false);
            restTicks = 0;
            cooldown = 900 + yuki.getRandom().nextInt(700);
        }
    }

    /**
     * Bed-sleeping AI: triggers when commanded via menu, at nighttime, or on rare autonomous naps.
     * Checks which sides of the bed are unblocked (right / left / foot-back), navigates around any
     * wall or obstacle to the chosen open side, then aligns Yuki cleanly onto the bed and drives
     * BED_MODE + BED_ANIM_TICKS (1=right, 2=left, 3=back) for smooth side-lying animations.
     */
    private static final class BedSleepGoal extends Goal {
        private final YukiEntity yuki;
        @Nullable
        private BlockPos bedHeadPos;
        @Nullable
        private Direction bedFacing;
        @Nullable
        private BlockPos approachPos;
        private int chosenMode = BED_NONE;
        private boolean mountedBed = false;
        private int sleepTicks = 0;
        private int maxNapTicks = 900;
        private int scanCooldown = 160;
        private int recalcTicks = 0;

        BedSleepGoal(YukiEntity yuki) {
            this.yuki = yuki;
            this.setControls(EnumSet.of(Control.MOVE, Control.LOOK));
        }

        private boolean isSideOpen(World world, BlockPos pos) {
            return world.getBlockState(pos).getCollisionShape(world, pos).isEmpty()
                    && world.getBlockState(pos.up()).getCollisionShape(world, pos.up()).isEmpty();
        }

        private boolean selectBedAndOpenSide() {
            World world = yuki.getWorld();
            BlockPos head = findNearestBedHead(world, yuki);
            if (head == null) return false;
            BlockState state = world.getBlockState(head);
            if (!(state.getBlock() instanceof BedBlock)) return false;

            Direction facing = state.get(BedBlock.FACING);
            BlockPos foot = head.offset(facing.getOpposite());

            // Check 3 open approach sides around the bed; upon arrival she uses the single BED_SLEEP side pose:
            BlockPos[] candidates = {
                    foot.offset(facing.rotateYClockwise()),
                    foot.offset(facing.rotateYCounterclockwise()),
                    foot.offset(facing.getOpposite())
            };
            int[] modes = {BED_SLEEP, BED_SLEEP, BED_SLEEP};

            int bestIdx = -1;
            double bestDistSq = Double.MAX_VALUE;
            for (int i = 0; i < 3; i++) {
                BlockPos c = candidates[i];
                if (isSideOpen(world, c) || isSideOpen(world, c.down())) {
                    BlockPos walkTarget = isSideOpen(world, c) ? c : c.down();
                    double dSq = yuki.squaredDistanceTo(walkTarget.getX() + 0.5D, walkTarget.getY(), walkTarget.getZ() + 0.5D);
                    if (dSq < bestDistSq) {
                        bestDistSq = dSq;
                        bestIdx = i;
                    }
                }
            }
            if (bestIdx < 0) return false;

            bedHeadPos = head;
            bedFacing = facing;
            approachPos = isSideOpen(world, candidates[bestIdx]) ? candidates[bestIdx] : candidates[bestIdx].down();
            chosenMode = modes[bestIdx];
            return true;
        }

        @Override
        public boolean canStart() {
            if (yuki.getTarget() != null || yuki.isTouchingWater() || yuki.isGathering() || yuki.getHugTicks() > 0) {
                return false;
            }
            if (yuki.sleepRequested) {
                if (!selectBedAndOpenSide()) {
                    yuki.sleepRequested = false;
                    yuki.bedKeepSleeping = false;
                    yuki.dataTracker.set(SLEEPING_BED, false);
                    return false;
                }
                return true;
            }
            if (yuki.getActionMode() == ACTION_STAY || yuki.isInSittingPose()) {
                return false;
            }
            if (scanCooldown > 0) {
                scanCooldown--;
                return false;
            }
            boolean night = yuki.getWorld().isNight();
            boolean randomNap = yuki.getNavigation().isIdle() && yuki.getRandom().nextInt(14) == 0;
            if (!night && !randomNap) {
                scanCooldown = 140;
                return false;
            }
            if (!selectBedAndOpenSide()) {
                scanCooldown = 260;
                return false;
            }
            yuki.bedKeepSleeping = night;
            return true;
        }

        @Override
        public void start() {
            mountedBed = false;
            sleepTicks = 0;
            recalcTicks = 0;
            maxNapTicks = yuki.getWorld().isNight() ? 14000 : (520 + yuki.getRandom().nextInt(480));
            yuki.setAmbientSitting(false);
            yuki.dataTracker.set(SLEEPING_BED, true);
            if (approachPos != null) {
                yuki.getNavigation().startMovingTo(
                        approachPos.getX() + 0.5D, approachPos.getY(), approachPos.getZ() + 0.5D, 0.82D);
            }
        }

        @Override
        public boolean shouldContinue() {
            if (bedHeadPos == null || bedFacing == null || approachPos == null) return false;
            if (yuki.getTarget() != null || yuki.isTouchingWater() || yuki.isGathering()) return false;
            if (!(yuki.getWorld().getBlockState(bedHeadPos).getBlock() instanceof BedBlock)) return false;
            if (!yuki.dataTracker.get(SLEEPING_BED)) return false;
            if (!yuki.bedKeepSleeping && yuki.getWorld().isDay() && sleepTicks >= maxNapTicks) return false;
            if (yuki.bedKeepSleeping && !yuki.sleepRequested && yuki.getWorld().isDay() && sleepTicks > 120) return false;
            return true;
        }

        @Override
        public void tick() {
            if (bedHeadPos == null || bedFacing == null || approachPos == null) return;
            double ax = approachPos.getX() + 0.5D;
            double ay = approachPos.getY();
            double az = approachPos.getZ() + 0.5D;

            if (!mountedBed) {
                double distSq = yuki.squaredDistanceTo(ax, ay, az);
                if (distSq <= 2.35D) {
                    mountedBed = true;
                    yuki.sleepRequested = false;
                    yuki.bedExitPos = approachPos;
                    yuki.getNavigation().stop();
                    yuki.setVelocity(Vec3d.ZERO);
                    yuki.setNoGravity(true);

                    BlockPos foot = bedHeadPos.offset(bedFacing.getOpposite());
                    double cx = (bedHeadPos.getX() + foot.getX()) * 0.5D + 0.5D;
                    double cy = bedHeadPos.getY();
                    double cz = (bedHeadPos.getZ() + foot.getZ()) * 0.5D + 0.5D;
                    float footYaw = bedFacing.getOpposite().asRotation();

                    yuki.refreshPositionAndAngles(cx, cy, cz, footYaw, 0.0F);
                    yuki.setBodyYaw(footYaw);
                    yuki.setHeadYaw(footYaw);
                    yuki.dataTracker.set(BED_MODE, BED_SLEEP);
                    yuki.dataTracker.set(BED_ANIM_TICKS, 200);
                    yuki.dataTracker.set(EXPRESSION, EXPR_SLEEPY);
                    yuki.grantOwnerAdvancement("sweet_dreams");
                } else if (--recalcTicks <= 0) {
                    recalcTicks = 18;
                    yuki.getNavigation().startMovingTo(ax, ay, az, 0.82D);
                }
                return;
            }

            // Hold Yuki/Sarah squarely resting on her side on the mattress (eyes closed, gentle breathing)
            BlockPos foot = bedHeadPos.offset(bedFacing.getOpposite());
            double cx = (bedHeadPos.getX() + foot.getX()) * 0.5D + 0.5D;
            double cy = bedHeadPos.getY();
            double cz = (bedHeadPos.getZ() + foot.getZ()) * 0.5D + 0.5D;
            float footYaw = bedFacing.getOpposite().asRotation();
            yuki.setPosition(cx, cy, cz);
            yuki.setVelocity(Vec3d.ZERO);
            yuki.setBodyYaw(footYaw);
            yuki.setHeadYaw(footYaw);
            yuki.setYaw(footYaw);
            yuki.setPitch(0.0F);
            yuki.dataTracker.set(BED_ANIM_TICKS, 200);
            sleepTicks++;
        }

        @Override
        public void stop() {
            bedHeadPos = null;
            bedFacing = null;
            approachPos = null;
            chosenMode = BED_NONE;
            mountedBed = false;
            sleepTicks = 0;
            scanCooldown = 500 + yuki.getRandom().nextInt(500);
            yuki.wakeUpFromBed();
        }
    }
}
`;
}
