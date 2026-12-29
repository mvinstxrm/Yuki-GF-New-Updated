package com.yukicompanion.entity;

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
