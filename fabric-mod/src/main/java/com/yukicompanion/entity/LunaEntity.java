package com.yukicompanion.entity;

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
