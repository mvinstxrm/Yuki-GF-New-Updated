package com.yukicompanion.entity;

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
