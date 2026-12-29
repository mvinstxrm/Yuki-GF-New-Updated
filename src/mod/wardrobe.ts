/**
 * Full Wardrobe System for Yuki & Sarah (Сара) — shared catalog, presets,
 * live Three.js recoloring/visibility engine, localStorage persistence, and
 * 2-block-tall Minecraft wardrobe prop builder.
 *
 * Categories (tabs in top-right of WardrobeModal & in-game WardrobeScreen):
 *   presets | top | bra | skirt | briefs | stockings | shoes | accessory
 */

import * as THREE from 'three';
import type { AltGarmentKey, YukiRig } from './sculptedRig';

export type WardrobeCharacterId = 'yuki' | 'sara' | 'hana' | 'luna';

export interface CompanionMeta {
  id: WardrobeCharacterId;
  name: string;
  heightLabel: string;
  theme: string;
  figure: string;
  personality: string;
}

export const COMPANION_LIST: CompanionMeta[] = [
  {
    id: 'yuki',
    name: 'Юки',
    heightLabel: '1.70 м',
    theme: 'Снег',
    figure: 'Классический силуэт',
    personality: 'Тихая, верная, заботливая',
  },
  {
    id: 'sara',
    name: 'Сара',
    heightLabel: '1.70 м',
    theme: 'Небо',
    figure: 'Стройная, изящная талия',
    personality: 'Светлая, нежная, мечтательная',
  },
  {
    id: 'hana',
    name: 'Хана',
    heightLabel: '1.58 м',
    theme: 'Сакура',
    figure: 'Миниатюрная, мягкие бёдра',
    personality: 'Солнечная, игривая, тёплая',
  },
  {
    id: 'luna',
    name: 'Луна',
    heightLabel: '1.79 м',
    theme: 'Сумерки',
    figure: 'Высокая, песочные часы',
    personality: 'Спокойная, защитница, загадочная',
  },
];

export type WardrobeSlot =
  | 'top'
  | 'bra'
  | 'skirt'
  | 'briefs'
  | 'stockings'
  | 'shoes'
  | 'accessory';

export type WardrobeTab = 'presets' | WardrobeSlot;

export interface WardrobeOption {
  id: string;
  label: string;
  primary: string;      // main hex color
  secondary: string;    // trim / accent / lace / sole hex
  accent?: string;      // bow / strap / gem hex
  hidden?: boolean;     // true = bare / none (e.g. barefoot, no stockings, no top/skirt)
  styleTag?: 'classic' | 'lace' | 'sport' | 'silk' | 'ribbon' | 'striped' | 'none';
  garmentType?: 'shirt' | 'sweater' | 'hoodie' | 'crop' | 'cardigan' | 'dress' | 'blazer' | 'tank' | 'pleated' | 'shorts' | 'pants' | 'wide_pants' | 'long_skirt' | 'none';
}

export interface WardrobeOutfit {
  top: string;
  bra: string;
  skirt: string;
  briefs: string;
  stockings: string;
  shoes: string;
  accessory: string;
}

export interface WardrobePreset {
  id: string;
  label: string;
  outfit: WardrobeOutfit;
}

export interface WardrobeTabMeta {
  id: WardrobeTab;
  label: string;
}

export const WARDROBE_TABS: WardrobeTabMeta[] = [
  { id: 'presets', label: 'Образы' },
  { id: 'top', label: 'Верх' },
  { id: 'bra', label: 'Лифчик' },
  { id: 'skirt', label: 'Низ' },
  { id: 'briefs', label: 'Трусики' },
  { id: 'stockings', label: 'Чулки' },
  { id: 'shoes', label: 'Обувь' },
  { id: 'accessory', label: 'Аксессуары' },
];

export const YUKI_WARDROBE: Record<WardrobeSlot, WardrobeOption[]> = {
  top: [
    { id: 'yuki_top_pearl', label: 'Жемчужная', primary: '#f2f3fa', secondary: '#cfd4ea', styleTag: 'classic' },
    { id: 'yuki_top_blush', label: 'Нежно-розовая', primary: '#f8dce6', secondary: '#d9a4b8', styleTag: 'classic' },
    { id: 'yuki_top_lavender', label: 'Лаванда', primary: '#e3ddf8', secondary: '#b3a6de', styleTag: 'ribbon' },
    { id: 'yuki_top_charcoal', label: 'Графит', primary: '#34364a', secondary: '#5e6282', styleTag: 'classic' },
    { id: 'yuki_top_mint', label: 'Мятный шёлк', primary: '#d9f2ea', secondary: '#8fc8b6', styleTag: 'silk' },
    { id: 'yuki_top_cocoa', label: 'Какао', primary: '#d6bfb2', secondary: '#8f6b5a', styleTag: 'classic' },
    { id: 'yuki_top_sweater', label: 'Свитер крем', primary: '#ece2d5', secondary: '#b8a58f', styleTag: 'classic', garmentType: 'sweater' },
    { id: 'yuki_top_hoodie', label: 'Худи дымка', primary: '#959eb5', secondary: '#5e6680', styleTag: 'sport', garmentType: 'hoodie' },
    { id: 'yuki_top_crop', label: 'Кроп белый', primary: '#f5f2f7', secondary: '#c8bdd9', styleTag: 'sport', garmentType: 'crop' },
    { id: 'yuki_top_cardigan', label: 'Кардиган', primary: '#b99f94', secondary: '#7d6359', styleTag: 'classic', garmentType: 'cardigan' },
    { id: 'yuki_top_dress_snow', label: 'Платье снег', primary: '#e6e1f4', secondary: '#8b7ec2', styleTag: 'silk', garmentType: 'dress' },
    { id: 'yuki_top_dress_rose', label: 'Платье роза', primary: '#e8c0cf', secondary: '#9e546f', styleTag: 'ribbon', garmentType: 'dress' },
    { id: 'yuki_top_blazer', label: 'Блейзер граф.', primary: '#393e56', secondary: '#1f2336', styleTag: 'classic', garmentType: 'blazer' },
    { id: 'yuki_top_tank', label: 'Майка графит', primary: '#49465e', secondary: '#2d2b3d', styleTag: 'sport', garmentType: 'tank' },
    { id: 'yuki_top_none', label: 'Без верха', primary: '#e1b2aa', secondary: '#c48883', hidden: true, styleTag: 'none', garmentType: 'none' },
  ],
  bra: [
    { id: 'yuki_bra_white', label: 'Белый шёлк', primary: '#f5f5fb', secondary: '#d7d8ec', accent: '#9fb0e0', styleTag: 'classic' },
    { id: 'yuki_bra_lace_pink', label: 'Розовое кружево', primary: '#f7c8d8', secondary: '#ffffff', accent: '#e38aa8', styleTag: 'lace' },
    { id: 'yuki_bra_black', label: 'Чёрный сатин', primary: '#252635', secondary: '#454761', accent: '#c9a6c8', styleTag: 'silk' },
    { id: 'yuki_bra_lavender', label: 'Лаванда', primary: '#cfc4f2', secondary: '#f2eefc', accent: '#8e7ed4', styleTag: 'lace' },
    { id: 'yuki_bra_burgundy', label: 'Бордо', primary: '#7d2940', secondary: '#b55670', accent: '#f2c8d4', styleTag: 'silk' },
    { id: 'yuki_bra_sport', label: 'Спорт-топ', primary: '#dfe4f2', secondary: '#4f5c82', accent: '#4f5c82', styleTag: 'sport' },
    { id: 'yuki_bra_sky', label: 'Небесный', primary: '#c8e0f7', secondary: '#edf5fd', accent: '#6b9ed4', styleTag: 'ribbon' },
  ],
  skirt: [
    { id: 'yuki_skirt_charcoal', label: 'Графит (ориг.)', primary: '#2f3246', secondary: '#1f2130', styleTag: 'classic' },
    { id: 'yuki_skirt_navy', label: 'Тёмно-синяя', primary: '#263358', secondary: '#17203a', styleTag: 'classic' },
    { id: 'yuki_skirt_plaid_rose', label: 'Пыльная роза', primary: '#8c5368', secondary: '#593040', styleTag: 'classic' },
    { id: 'yuki_skirt_cream', label: 'Кремовая', primary: '#ede4d8', secondary: '#c9b8a3', styleTag: 'silk' },
    { id: 'yuki_skirt_lavender', label: 'Сирень', primary: '#74689c', secondary: '#4b416c', styleTag: 'classic' },
    { id: 'yuki_skirt_forest', label: 'Изумруд', primary: '#2d574c', secondary: '#1b362f', styleTag: 'classic' },
    { id: 'yuki_skirt_shorts', label: 'Шорты деним', primary: '#5c789e', secondary: '#3b4e6b', styleTag: 'sport', garmentType: 'shorts' },
    { id: 'yuki_skirt_pants', label: 'Джинсы индиго', primary: '#3f5478', secondary: '#25334d', styleTag: 'classic', garmentType: 'pants' },
    { id: 'yuki_skirt_long', label: 'Миди графит', primary: '#49455c', secondary: '#292638', styleTag: 'silk', garmentType: 'long_skirt' },
    { id: 'yuki_skirt_wide', label: 'Палаццо крем', primary: '#ded4c8', secondary: '#9e9080', styleTag: 'silk', garmentType: 'wide_pants' },
    { id: 'yuki_skirt_none', label: 'Без низа', primary: '#e1b2aa', secondary: '#c48883', hidden: true, styleTag: 'none', garmentType: 'none' },
  ],
  briefs: [
    { id: 'yuki_brief_white', label: 'Белые классик', primary: '#f5f5fb', secondary: '#d4d6ea', accent: '#b3bddf', styleTag: 'classic' },
    { id: 'yuki_brief_pink', label: 'Розовые с кружевом', primary: '#f6c5d6', secondary: '#fff5f8', accent: '#df86a5', styleTag: 'lace' },
    { id: 'yuki_brief_black', label: 'Чёрные сатин', primary: '#242533', secondary: '#494c66', accent: '#c59fc0', styleTag: 'silk' },
    { id: 'yuki_brief_lavender', label: 'Лавандовые', primary: '#cdc2f0', secondary: '#f3f0fc', accent: '#8c7ad1', styleTag: 'ribbon' },
    { id: 'yuki_brief_burgundy', label: 'Бордовые', primary: '#7d2940', secondary: '#bd5c77', accent: '#f3cad6', styleTag: 'lace' },
    { id: 'yuki_brief_sport', label: 'Спорт-полоса', primary: '#dde3f2', secondary: '#4b5982', accent: '#4b5982', styleTag: 'sport' },
    { id: 'yuki_brief_mint', label: 'Мятные', primary: '#bfe8dc', secondary: '#effaf6', accent: '#62b39b', styleTag: 'striped' },
  ],
  stockings: [
    { id: 'yuki_stk_charcoal', label: 'Тёмно-серые', primary: '#2f3040', secondary: '#4a4c64', styleTag: 'classic' },
    { id: 'yuki_stk_white', label: 'Белые гольфы', primary: '#f2f3f9', secondary: '#ccd0e4', styleTag: 'classic' },
    { id: 'yuki_stk_black', label: 'Чёрные', primary: '#1e1f29', secondary: '#3c3e52', styleTag: 'silk' },
    { id: 'yuki_stk_lavender', label: 'Лавандовые', primary: '#8c80b8', secondary: '#c5bbe8', styleTag: 'classic' },
    { id: 'yuki_stk_rose', label: 'Пудровые', primary: '#c88fa3', secondary: '#edd0da', styleTag: 'ribbon' },
    { id: 'yuki_stk_navy', label: 'Тёмно-синие', primary: '#253152', secondary: '#4d6094', styleTag: 'striped' },
    { id: 'yuki_stk_none', label: 'Без чулок', primary: '#e1b2aa', secondary: '#c48883', hidden: true, styleTag: 'none' },
  ],
  shoes: [
    { id: 'yuki_shoe_orig', label: 'Кеды графит', primary: '#2e3142', secondary: '#eceef7', styleTag: 'classic' },
    { id: 'yuki_shoe_white', label: 'Белые кеды', primary: '#eff1f8', secondary: '#b9bfd6', styleTag: 'classic' },
    { id: 'yuki_shoe_pink', label: 'Розовые', primary: '#df9db2', secondary: '#fff2f6', styleTag: 'classic' },
    { id: 'yuki_shoe_brown', label: 'Шоколад лоферы', primary: '#5e4033', secondary: '#c9b3a1', styleTag: 'classic' },
    { id: 'yuki_shoe_navy', label: 'Ночной синий', primary: '#243154', secondary: '#dde4f5', styleTag: 'classic' },
    { id: 'yuki_shoe_none', label: 'Босиком', primary: '#e1b2aa', secondary: '#c48883', hidden: true, styleTag: 'none' },
  ],
  accessory: [
    { id: 'yuki_acc_none', label: 'Без аксессуаров', primary: '#49506a', secondary: '#7781a3', hidden: true, styleTag: 'none' },
    { id: 'yuki_acc_lavender', label: 'Лавандовый бант', primary: '#9e8ee0', secondary: '#d8d0fa', accent: '#7564bd', styleTag: 'ribbon' },
    { id: 'yuki_acc_rose', label: 'Розовый чокер', primary: '#d97fa0', secondary: '#f8d2df', accent: '#ffd3e1', styleTag: 'ribbon' },
    { id: 'yuki_acc_midnight', label: 'Чёрный бархат', primary: '#242636', secondary: '#8fa4dc', accent: '#c9d7ff', styleTag: 'classic' },
    { id: 'yuki_acc_pearl', label: 'Жемчужный сет', primary: '#eff1fb', secondary: '#c6cde8', accent: '#9fb4ec', styleTag: 'silk' },
    { id: 'yuki_acc_burgundy', label: 'Винный бант', primary: '#7e2a42', secondary: '#c45b78', accent: '#f3cad6', styleTag: 'ribbon' },
  ],
};

export const SARA_WARDROBE: Record<WardrobeSlot, WardrobeOption[]> = {
  top: [
    { id: 'sara_top_sky', label: 'Сейлор-блюз', primary: '#eef3fc', secondary: '#24345a', styleTag: 'classic' },
    { id: 'sara_top_azure', label: 'Небесная', primary: '#cfe4fb', secondary: '#5e8cc4', styleTag: 'silk' },
    { id: 'sara_top_navy', label: 'Ночное небо', primary: '#233154', secondary: '#9bc4f2', styleTag: 'classic' },
    { id: 'sara_top_peach', label: 'Персик', primary: '#fae3d9', secondary: '#d49a84', styleTag: 'ribbon' },
    { id: 'sara_top_lilac', label: 'Сирень', primary: '#e6dcf7', secondary: '#a48fd1', styleTag: 'classic' },
    { id: 'sara_top_mint', label: 'Морская пена', primary: '#d4f2f0', secondary: '#6db5b0', styleTag: 'silk' },
    { id: 'sara_top_sweater', label: 'Свитер небо', primary: '#c9e0f5', secondary: '#7ea8cf', styleTag: 'classic', garmentType: 'sweater' },
    { id: 'sara_top_hoodie', label: 'Худи лёд', primary: '#d8e6f5', secondary: '#89a8c9', styleTag: 'sport', garmentType: 'hoodie' },
    { id: 'sara_top_crop', label: 'Кроп лазурь', primary: '#a8cef0', secondary: '#5587bd', styleTag: 'sport', garmentType: 'crop' },
    { id: 'sara_top_cardigan', label: 'Кардиган', primary: '#e8e2f2', secondary: '#a494c2', styleTag: 'classic', garmentType: 'cardigan' },
    { id: 'sara_top_dress_sky', label: 'Платье небо', primary: '#cce3fa', secondary: '#4f80b8', styleTag: 'silk', garmentType: 'dress' },
    { id: 'sara_top_dress_navy', label: 'Платье ночь', primary: '#2d3f6b', secondary: '#8ab4e8', styleTag: 'ribbon', garmentType: 'dress' },
    { id: 'sara_top_blazer', label: 'Блейзер флот', primary: '#28385e', secondary: '#141e38', styleTag: 'classic', garmentType: 'blazer' },
    { id: 'sara_top_tank', label: 'Майка лазурь', primary: '#d8ecfc', secondary: '#679bd1', styleTag: 'sport', garmentType: 'tank' },
    { id: 'sara_top_none', label: 'Без верха', primary: '#e1b2aa', secondary: '#c48883', hidden: true, styleTag: 'none', garmentType: 'none' },
  ],
  bra: [
    { id: 'sara_bra_sailor', label: 'Бело-синее бандо', primary: '#eef3fc', secondary: '#213054', accent: '#79ace6', styleTag: 'ribbon' },
    { id: 'sara_bra_sky', label: 'Голубое кружево', primary: '#b9daf8', secondary: '#f2f8ff', accent: '#558ac7', styleTag: 'lace' },
    { id: 'sara_bra_navy', label: 'Тёмно-синий шёлк', primary: '#1e2c4e', secondary: '#456199', accent: '#b7d8fa', styleTag: 'silk' },
    { id: 'sara_bra_white', label: 'Облако', primary: '#f7f8fe', secondary: '#d5ddf2', accent: '#91b8eb', styleTag: 'classic' },
    { id: 'sara_bra_peach', label: 'Нежный персик', primary: '#f7cfc2', secondary: '#fff5f2', accent: '#de8e7a', styleTag: 'lace' },
    { id: 'sara_bra_amethyst', label: 'Аметист', primary: '#9f80cc', secondary: '#dfd1f5', accent: '#5a3f8c', styleTag: 'silk' },
    { id: 'sara_bra_sport', label: 'Спорт-морской', primary: '#dce8f7', secondary: '#284575', accent: '#5da0e0', styleTag: 'sport' },
  ],
  skirt: [
    { id: 'sara_skirt_navy', label: 'Морской синий', primary: '#26365e', secondary: '#18233f', styleTag: 'classic' },
    { id: 'sara_skirt_sky', label: 'Голубая плиссе', primary: '#6392c7', secondary: '#3f6796', styleTag: 'classic' },
    { id: 'sara_skirt_white', label: 'Снежная', primary: '#eef1f9', secondary: '#c5cde0', styleTag: 'silk' },
    { id: 'sara_skirt_amethyst', label: 'Аметист', primary: '#68548c', secondary: '#44355e', styleTag: 'classic' },
    { id: 'sara_skirt_teal', label: 'Бирюза', primary: '#2f6f78', secondary: '#1d4950', styleTag: 'classic' },
    { id: 'sara_skirt_denim', label: 'Деним', primary: '#496387', secondary: '#2e415c', styleTag: 'classic' },
    { id: 'sara_skirt_shorts', label: 'Шорты белые', primary: '#edf2fa', secondary: '#b8c6de', styleTag: 'sport', garmentType: 'shorts' },
    { id: 'sara_skirt_pants', label: 'Брюки флот', primary: '#2d3f63', secondary: '#1a263d', styleTag: 'classic', garmentType: 'pants' },
    { id: 'sara_skirt_long', label: 'Миди небо', primary: '#6388b8', secondary: '#3e5b82', styleTag: 'silk', garmentType: 'long_skirt' },
    { id: 'sara_skirt_wide', label: 'Палаццо белый', primary: '#edf2fa', secondary: '#a9b9d4', styleTag: 'silk', garmentType: 'wide_pants' },
    { id: 'sara_skirt_none', label: 'Без низа', primary: '#e1b2aa', secondary: '#c48883', hidden: true, styleTag: 'none', garmentType: 'none' },
  ],
  briefs: [
    { id: 'sara_brief_sailor', label: 'С бантиками', primary: '#eef3fc', secondary: '#213054', accent: '#79ace6', styleTag: 'ribbon' },
    { id: 'sara_brief_sky', label: 'Небесное кружево', primary: '#b9daf8', secondary: '#f2f8ff', accent: '#4d82bf', styleTag: 'lace' },
    { id: 'sara_brief_navy', label: 'Звёздная ночь', primary: '#1e2c4e', secondary: '#4a68a6', accent: '#a8d0fa', styleTag: 'silk' },
    { id: 'sara_brief_white', label: 'Облачные', primary: '#f7f8fe', secondary: '#d5ddf2', accent: '#8cb6eb', styleTag: 'classic' },
    { id: 'sara_brief_peach', label: 'Персиковые', primary: '#f7cfc2', secondary: '#fff5f2', accent: '#e0917d', styleTag: 'lace' },
    { id: 'sara_brief_amethyst', label: 'Аметистовые', primary: '#9f80cc', secondary: '#e4d8f7', accent: '#5a3f8c', styleTag: 'ribbon' },
    { id: 'sara_brief_striped', label: 'Полоска море', primary: '#e4effc', secondary: '#365a8f', accent: '#6fa7e3', styleTag: 'striped' },
  ],
  stockings: [
    { id: 'sara_stk_navy', label: 'Тёмно-синие', primary: '#243254', secondary: '#5e88c2', styleTag: 'striped' },
    { id: 'sara_stk_white', label: 'Белые с каймой', primary: '#f0f4fc', secondary: '#79ace6', styleTag: 'striped' },
    { id: 'sara_stk_sky', label: 'Голубые', primary: '#6f9cd1', secondary: '#bdd7f5', styleTag: 'classic' },
    { id: 'sara_stk_black', label: 'Чёрные', primary: '#1f212d', secondary: '#434a66', styleTag: 'silk' },
    { id: 'sara_stk_amethyst', label: 'Сиреневые', primary: '#7a65a3', secondary: '#c8b8eb', styleTag: 'classic' },
    { id: 'sara_stk_cream', label: 'Молочные', primary: '#f2ece4', secondary: '#cfc3b4', styleTag: 'classic' },
    { id: 'sara_stk_none', label: 'Без чулок', primary: '#e1b2aa', secondary: '#c48883', hidden: true, styleTag: 'none' },
  ],
  shoes: [
    { id: 'sara_shoe_navy', label: 'Кеды морские', primary: '#253559', secondary: '#eef3fc', styleTag: 'classic' },
    { id: 'sara_shoe_white', label: 'Белые звёздные', primary: '#f0f4fc', secondary: '#8cb4e6', styleTag: 'classic' },
    { id: 'sara_shoe_sky', label: 'Голубые', primary: '#5d8dc4', secondary: '#eef5fd', styleTag: 'classic' },
    { id: 'sara_shoe_silver', label: 'Серебряные', primary: '#c5cddf', secondary: '#55607c', styleTag: 'silk' },
    { id: 'sara_shoe_amethyst', label: 'Аметист', primary: '#614c87', secondary: '#e4dcf5', styleTag: 'classic' },
    { id: 'sara_shoe_none', label: 'Босиком', primary: '#e1b2aa', secondary: '#c48883', hidden: true, styleTag: 'none' },
  ],
  accessory: [
    { id: 'sara_acc_orig', label: 'Ленты неба (ориг.)', primary: '#263861', secondary: '#7eb2ec', accent: '#c9e6ff', styleTag: 'ribbon' },
    { id: 'sara_acc_amethyst', label: 'Кристалл аметист', primary: '#5d3e8f', secondary: '#b996f0', accent: '#e7d6ff', styleTag: 'ribbon' },
    { id: 'sara_acc_pearl', label: 'Белый жемчуг', primary: '#eef2fc', secondary: '#a4bee6', accent: '#ffffff', styleTag: 'silk' },
    { id: 'sara_acc_rose', label: 'Сакура', primary: '#c45e81', secondary: '#f5b8cd', accent: '#ffe8f0', styleTag: 'ribbon' },
    { id: 'sara_acc_gold', label: 'Звёздное золото', primary: '#344166', secondary: '#e0b965', accent: '#fff0b8', styleTag: 'classic' },
    { id: 'sara_acc_none', label: 'Без аксессуаров', primary: '#49506a', secondary: '#7781a3', hidden: true, styleTag: 'none' },
  ],
};

export const YUKI_PRESETS: WardrobePreset[] = [
  {
    id: 'yuki_preset_classic',
    label: 'Классика Юки',
    outfit: {
      top: 'yuki_top_pearl',
      bra: 'yuki_bra_white',
      skirt: 'yuki_skirt_charcoal',
      briefs: 'yuki_brief_white',
      stockings: 'yuki_stk_charcoal',
      shoes: 'yuki_shoe_orig',
      accessory: 'yuki_acc_none',
    },
  },
  {
    id: 'yuki_preset_sakura',
    label: 'Нежная сакура',
    outfit: {
      top: 'yuki_top_blush',
      bra: 'yuki_bra_lace_pink',
      skirt: 'yuki_skirt_plaid_rose',
      briefs: 'yuki_brief_pink',
      stockings: 'yuki_stk_white',
      shoes: 'yuki_shoe_pink',
      accessory: 'yuki_acc_rose',
    },
  },
  {
    id: 'yuki_preset_lavender',
    label: 'Лавандовый вечер',
    outfit: {
      top: 'yuki_top_lavender',
      bra: 'yuki_bra_lavender',
      skirt: 'yuki_skirt_lavender',
      briefs: 'yuki_brief_lavender',
      stockings: 'yuki_stk_lavender',
      shoes: 'yuki_shoe_white',
      accessory: 'yuki_acc_lavender',
    },
  },
  {
    id: 'yuki_preset_midnight',
    label: 'Тёмный сатин',
    outfit: {
      top: 'yuki_top_charcoal',
      bra: 'yuki_bra_black',
      skirt: 'yuki_skirt_charcoal',
      briefs: 'yuki_brief_black',
      stockings: 'yuki_stk_black',
      shoes: 'yuki_shoe_navy',
      accessory: 'yuki_acc_midnight',
    },
  },
  {
    id: 'yuki_preset_mint',
    label: 'Летний бриз',
    outfit: {
      top: 'yuki_top_mint',
      bra: 'yuki_bra_sky',
      skirt: 'yuki_skirt_cream',
      briefs: 'yuki_brief_mint',
      stockings: 'yuki_stk_none',
      shoes: 'yuki_shoe_white',
      accessory: 'yuki_acc_pearl',
    },
  },
  {
    id: 'yuki_preset_dress',
    label: 'Платье-сарафан',
    outfit: {
      top: 'yuki_top_dress_snow',
      bra: 'yuki_bra_white',
      skirt: 'yuki_skirt_charcoal',
      briefs: 'yuki_brief_white',
      stockings: 'yuki_stk_white',
      shoes: 'yuki_shoe_white',
      accessory: 'yuki_acc_lavender',
    },
  },
  {
    id: 'yuki_preset_casual',
    label: 'Повседневный',
    outfit: {
      top: 'yuki_top_sweater',
      bra: 'yuki_bra_white',
      skirt: 'yuki_skirt_wide',
      briefs: 'yuki_brief_white',
      stockings: 'yuki_stk_none',
      shoes: 'yuki_shoe_brown',
      accessory: 'yuki_acc_none',
    },
  },
  {
    id: 'yuki_preset_home',
    label: 'Домашний сет',
    outfit: {
      top: 'yuki_top_none',
      bra: 'yuki_bra_lace_pink',
      skirt: 'yuki_skirt_none',
      briefs: 'yuki_brief_pink',
      stockings: 'yuki_stk_white',
      shoes: 'yuki_shoe_none',
      accessory: 'yuki_acc_rose',
    },
  },
];

export const SARA_PRESETS: WardrobePreset[] = [
  {
    id: 'sara_preset_classic',
    label: 'Классика Сары',
    outfit: {
      top: 'sara_top_sky',
      bra: 'sara_bra_sailor',
      skirt: 'sara_skirt_navy',
      briefs: 'sara_brief_sailor',
      stockings: 'sara_stk_navy',
      shoes: 'sara_shoe_navy',
      accessory: 'sara_acc_orig',
    },
  },
  {
    id: 'sara_preset_starlight',
    label: 'Звёздная ночь',
    outfit: {
      top: 'sara_top_navy',
      bra: 'sara_bra_navy',
      skirt: 'sara_skirt_navy',
      briefs: 'sara_brief_navy',
      stockings: 'sara_stk_black',
      shoes: 'sara_shoe_silver',
      accessory: 'sara_acc_gold',
    },
  },
  {
    id: 'sara_preset_amethyst',
    label: 'Аметист',
    outfit: {
      top: 'sara_top_lilac',
      bra: 'sara_bra_amethyst',
      skirt: 'sara_skirt_amethyst',
      briefs: 'sara_brief_amethyst',
      stockings: 'sara_stk_amethyst',
      shoes: 'sara_shoe_amethyst',
      accessory: 'sara_acc_amethyst',
    },
  },
  {
    id: 'sara_preset_cloud',
    label: 'Облачная',
    outfit: {
      top: 'sara_top_azure',
      bra: 'sara_bra_white',
      skirt: 'sara_skirt_white',
      briefs: 'sara_brief_white',
      stockings: 'sara_stk_white',
      shoes: 'sara_shoe_white',
      accessory: 'sara_acc_pearl',
    },
  },
  {
    id: 'sara_preset_peach',
    label: 'Рассвет',
    outfit: {
      top: 'sara_top_peach',
      bra: 'sara_bra_peach',
      skirt: 'sara_skirt_denim',
      briefs: 'sara_brief_peach',
      stockings: 'sara_stk_cream',
      shoes: 'sara_shoe_white',
      accessory: 'sara_acc_rose',
    },
  },
  {
    id: 'sara_preset_home',
    label: 'Домашний сет',
    outfit: {
      top: 'sara_top_none',
      bra: 'sara_bra_sky',
      skirt: 'sara_skirt_none',
      briefs: 'sara_brief_sky',
      stockings: 'sara_stk_white',
      shoes: 'sara_shoe_none',
      accessory: 'sara_acc_orig',
    },
  },
];

export const HANA_WARDROBE: Record<WardrobeSlot, WardrobeOption[]> = {
  top: [
    { id: 'hana_top_cream', label: 'Крем-сакура', primary: '#f5eae1', secondary: '#9e3b56', styleTag: 'ribbon' },
    { id: 'hana_top_blush', label: 'Персиковый цвет', primary: '#fad9d2', secondary: '#d47482', styleTag: 'classic' },
    { id: 'hana_top_berry', label: 'Ягодный', primary: '#8f304c', secondary: '#f8e6e2', styleTag: 'classic' },
    { id: 'hana_top_honey', label: 'Мёд и молоко', primary: '#f7e5c3', secondary: '#b87642', styleTag: 'silk' },
    { id: 'hana_top_mint', label: 'Матча-крем', primary: '#dcebd9', secondary: '#6c8f68', styleTag: 'classic' },
    { id: 'hana_top_cocoa', label: 'Карамель', primary: '#d9b59c', secondary: '#7c4c3a', styleTag: 'ribbon' },
    { id: 'hana_top_sweater', label: 'Свитер мёд', primary: '#f2dcb8', secondary: '#ba925c', styleTag: 'classic', garmentType: 'sweater' },
    { id: 'hana_top_hoodie', label: 'Худи роза', primary: '#f2c7cf', secondary: '#bf7c89', styleTag: 'sport', garmentType: 'hoodie' },
    { id: 'hana_top_crop', label: 'Кроп мята', primary: '#cfe8d2', secondary: '#78a87e', styleTag: 'sport', garmentType: 'crop' },
    { id: 'hana_top_cardigan', label: 'Кардиган', primary: '#d9b8a3', secondary: '#966d56', styleTag: 'classic', garmentType: 'cardigan' },
    { id: 'hana_top_dress_peach', label: 'Платье сакура', primary: '#f5cfd6', secondary: '#b04864', styleTag: 'ribbon', garmentType: 'dress' },
    { id: 'hana_top_dress_sage', label: 'Платье матча', primary: '#d2e6cf', secondary: '#5e825a', styleTag: 'silk', garmentType: 'dress' },
    { id: 'hana_top_blazer', label: 'Блейзер какао', primary: '#6e493c', secondary: '#3e251c', styleTag: 'classic', garmentType: 'blazer' },
    { id: 'hana_top_tank', label: 'Майка крем', primary: '#faf0e4', secondary: '#cf9e84', styleTag: 'sport', garmentType: 'tank' },
    { id: 'hana_top_none', label: 'Без верха', primary: '#efbeb3', secondary: '#d29388', hidden: true, styleTag: 'none', garmentType: 'none' },
  ],
  bra: [
    { id: 'hana_bra_blush', label: 'Сакура и бант', primary: '#fcebe8', secondary: '#b54461', accent: '#f094a8', styleTag: 'ribbon' },
    { id: 'hana_bra_peach', label: 'Персик кружево', primary: '#f9d0c5', secondary: '#fff5f2', accent: '#e07a7c', styleTag: 'lace' },
    { id: 'hana_bra_berry', label: 'Ягодный шёлк', primary: '#8f2d49', secondary: '#d67892', accent: '#ffccd6', styleTag: 'silk' },
    { id: 'hana_bra_cream', label: 'Молочный', primary: '#fdf4e8', secondary: '#d9b89c', accent: '#d97c8a', styleTag: 'classic' },
    { id: 'hana_bra_gold', label: 'Медовый атлас', primary: '#f5d79f', secondary: '#fff8ea', accent: '#c98838', styleTag: 'silk' },
    { id: 'hana_bra_sport', label: 'Спорт-роза', primary: '#f5dfe3', secondary: '#9e3b56', accent: '#e68c9e', styleTag: 'sport' },
    { id: 'hana_bra_matcha', label: 'Матча-кружево', primary: '#d2e6cc', secondary: '#f4faf2', accent: '#75a36f', styleTag: 'lace' },
  ],
  skirt: [
    { id: 'hana_skirt_burgundy', label: 'Бордо (ориг.)', primary: '#6b283f', secondary: '#34111d', styleTag: 'classic' },
    { id: 'hana_skirt_rose', label: 'Пыльная роза', primary: '#b56075', secondary: '#733144', styleTag: 'classic' },
    { id: 'hana_skirt_cream', label: 'Ванильная', primary: '#f3e7d8', secondary: '#c9b09a', styleTag: 'silk' },
    { id: 'hana_skirt_cocoa', label: 'Корица', primary: '#7a4b3d', secondary: '#4a2a21', styleTag: 'classic' },
    { id: 'hana_skirt_sage', label: 'Шалфей', primary: '#5a7d60', secondary: '#364f3a', styleTag: 'classic' },
    { id: 'hana_skirt_apricot', label: 'Абрикос', primary: '#d99375', secondary: '#9c5c42', styleTag: 'classic' },
    { id: 'hana_skirt_shorts', label: 'Шорты песок', primary: '#dec5a8', secondary: '#a68b6c', styleTag: 'sport', garmentType: 'shorts' },
    { id: 'hana_skirt_pants', label: 'Джинсы св.', primary: '#7a9ec2', secondary: '#4d6f94', styleTag: 'classic', garmentType: 'pants' },
    { id: 'hana_skirt_long', label: 'Миди роза', primary: '#b56e7f', secondary: '#783e4d', styleTag: 'silk', garmentType: 'long_skirt' },
    { id: 'hana_skirt_wide', label: 'Палаццо мёд', primary: '#e8d4b7', secondary: '#ad906c', styleTag: 'silk', garmentType: 'wide_pants' },
    { id: 'hana_skirt_none', label: 'Без низа', primary: '#efbeb3', secondary: '#d29388', hidden: true, styleTag: 'none', garmentType: 'none' },
  ],
  briefs: [
    { id: 'hana_brief_blush', label: 'Сакура с бантом', primary: '#fcebe8', secondary: '#b54461', accent: '#f094a8', styleTag: 'ribbon' },
    { id: 'hana_brief_peach', label: 'Персиковые', primary: '#f9d0c5', secondary: '#fff5f2', accent: '#e07a7c', styleTag: 'lace' },
    { id: 'hana_brief_berry', label: 'Ягодные', primary: '#8f2d49', secondary: '#d67892', accent: '#ffccd6', styleTag: 'silk' },
    { id: 'hana_brief_cream', label: 'Ванильные', primary: '#fdf4e8', secondary: '#d9b89c', accent: '#d97c8a', styleTag: 'classic' },
    { id: 'hana_brief_gold', label: 'Медовые', primary: '#f5d79f', secondary: '#fff8ea', accent: '#c98838', styleTag: 'ribbon' },
    { id: 'hana_brief_striped', label: 'Полоска роза', primary: '#fceef0', secondary: '#b84b68', accent: '#ed9aab', styleTag: 'striped' },
    { id: 'hana_brief_matcha', label: 'Матча', primary: '#d2e6cc', secondary: '#f4faf2', accent: '#75a36f', styleTag: 'lace' },
  ],
  stockings: [
    { id: 'hana_stk_cream', label: 'Молочные (ориг.)', primary: '#f0e1dc', secondary: '#b84664', styleTag: 'striped' },
    { id: 'hana_stk_blush', label: 'Нежно-розовые', primary: '#f2ccd2', secondary: '#c76981', styleTag: 'striped' },
    { id: 'hana_stk_cocoa', label: 'Какао', primary: '#6e4c42', secondary: '#bfa095', styleTag: 'classic' },
    { id: 'hana_stk_white', label: 'Белые гольфы', primary: '#fcf6f2', secondary: '#deb8be', styleTag: 'classic' },
    { id: 'hana_stk_burgundy', label: 'Бордовые', primary: '#5e2336', secondary: '#a85168', styleTag: 'silk' },
    { id: 'hana_stk_black', label: 'Чёрные', primary: '#241c20', secondary: '#5e3c48', styleTag: 'classic' },
    { id: 'hana_stk_none', label: 'Без чулок', primary: '#efbeb3', secondary: '#d29388', hidden: true, styleTag: 'none' },
  ],
  shoes: [
    { id: 'hana_shoe_cream', label: 'Кеды крем-бордо', primary: '#f2e3dc', secondary: '#9e3b56', styleTag: 'classic' },
    { id: 'hana_shoe_berry', label: 'Ягодные', primary: '#8f304c', secondary: '#fcebe8', styleTag: 'classic' },
    { id: 'hana_shoe_cocoa', label: 'Лоферы карамель', primary: '#6e4736', secondary: '#e8d0be', styleTag: 'classic' },
    { id: 'hana_shoe_pink', label: 'Сакура', primary: '#e8a2b2', secondary: '#fff5f7', styleTag: 'classic' },
    { id: 'hana_shoe_white', label: 'Белоснежные', primary: '#faf5f2', secondary: '#d9a4a8', styleTag: 'classic' },
    { id: 'hana_shoe_none', label: 'Босиком', primary: '#efbeb3', secondary: '#d29388', hidden: true, styleTag: 'none' },
  ],
  accessory: [
    { id: 'hana_acc_orig', label: 'Ленты сакуры', primary: '#b84664', secondary: '#ffc9d6', accent: '#ffe07d', styleTag: 'ribbon' },
    { id: 'hana_acc_gold', label: 'Мёд и золото', primary: '#b87638', secondary: '#f7d894', accent: '#fff2cc', styleTag: 'ribbon' },
    { id: 'hana_acc_cream', label: 'Белый цветок', primary: '#e8d8d0', secondary: '#fff7f2', accent: '#f7b2c4', styleTag: 'silk' },
    { id: 'hana_acc_berry', label: 'Спелая вишня', primary: '#78223a', secondary: '#e07d96', accent: '#ffd6e0', styleTag: 'ribbon' },
    { id: 'hana_acc_matcha', label: 'Весенний лист', primary: '#5a8056', secondary: '#c7e3c3', accent: '#ffe699', styleTag: 'classic' },
    { id: 'hana_acc_none', label: 'Без аксессуаров', primary: '#6e4c4a', secondary: '#a67b78', hidden: true, styleTag: 'none' },
  ],
};

export const LUNA_WARDROBE: Record<WardrobeSlot, WardrobeOption[]> = {
  top: [
    { id: 'luna_top_twilight', label: 'Сумерки (ориг.)', primary: '#453d5c', secondary: '#b7a6e0', styleTag: 'classic' },
    { id: 'luna_top_obsidian', label: 'Обсидиан', primary: '#1e1a2b', secondary: '#9f88d6', styleTag: 'silk' },
    { id: 'luna_top_moon', label: 'Лунный свет', primary: '#e5dff5', secondary: '#4c3875', styleTag: 'classic' },
    { id: 'luna_top_plum', label: 'Слива', primary: '#5c2d4f', secondary: '#d4b5e6', styleTag: 'ribbon' },
    { id: 'luna_top_slate', label: 'Звёздный шифер', primary: '#31374f', secondary: '#c5d1f5', styleTag: 'classic' },
    { id: 'luna_top_wine', label: 'Ночное вино', primary: '#4d1f30', secondary: '#cf9cb3', styleTag: 'silk' },
    { id: 'luna_top_sweater', label: 'Свитер слива', primary: '#563963', secondary: '#2f1c38', styleTag: 'classic', garmentType: 'sweater' },
    { id: 'luna_top_hoodie', label: 'Худи графит', primary: '#353245', secondary: '#1c1a26', styleTag: 'sport', garmentType: 'hoodie' },
    { id: 'luna_top_crop', label: 'Кроп бордо', primary: '#63223a', secondary: '#360f1e', styleTag: 'sport', garmentType: 'crop' },
    { id: 'luna_top_cardigan', label: 'Кардиган', primary: '#2d2838', secondary: '#181521', styleTag: 'classic', garmentType: 'cardigan' },
    { id: 'luna_top_dress_plum', label: 'Платье сумерки', primary: '#493166', secondary: '#b8a0eb', styleTag: 'silk', garmentType: 'dress' },
    { id: 'luna_top_dress_wine', label: 'Платье вино', primary: '#5e2138', secondary: '#d48aa5', styleTag: 'ribbon', garmentType: 'dress' },
    { id: 'luna_top_blazer', label: 'Блейзер полночь', primary: '#221e30', secondary: '#0e0b16', styleTag: 'classic', garmentType: 'blazer' },
    { id: 'luna_top_tank', label: 'Майка обсидиан', primary: '#262233', secondary: '#0f0d16', styleTag: 'sport', garmentType: 'tank' },
    { id: 'luna_top_none', label: 'Без верха', primary: '#dcb8be', secondary: '#ba8c96', hidden: true, styleTag: 'none', garmentType: 'none' },
  ],
  bra: [
    { id: 'luna_bra_twilight', label: 'Фиолетовое кружево', primary: '#261a30', secondary: '#9b82c7', accent: '#cab8eb', styleTag: 'lace' },
    { id: 'luna_bra_black', label: 'Чёрный бархат', primary: '#17141f', secondary: '#4a3d66', accent: '#d6c8f5', styleTag: 'silk' },
    { id: 'luna_bra_wine', label: 'Бордовый шёлк', primary: '#591e34', secondary: '#a65373', accent: '#f0cad9', styleTag: 'silk' },
    { id: 'luna_bra_moon', label: 'Лунный жемчуг', primary: '#e6dff5', secondary: '#5c4685', accent: '#a48cd9', styleTag: 'ribbon' },
    { id: 'luna_bra_amethyst', label: 'Аметист', primary: '#634399', secondary: '#c5b0ed', accent: '#ffffff', styleTag: 'lace' },
    { id: 'luna_bra_sport', label: 'Спорт-индиго', primary: '#2d2942', secondary: '#8978b8', accent: '#d2c7f2', styleTag: 'sport' },
    { id: 'luna_bra_emerald', label: 'Ночной изумруд', primary: '#1d403d', secondary: '#619e96', accent: '#c9f0ea', styleTag: 'silk' },
  ],
  skirt: [
    { id: 'luna_skirt_twilight', label: 'Полночь (ориг.)', primary: '#32224a', secondary: '#160f24', styleTag: 'classic' },
    { id: 'luna_skirt_black', label: 'Чёрная длинная', primary: '#1c1824', secondary: '#0e0b14', styleTag: 'silk' },
    { id: 'luna_skirt_lavender', label: 'Дымчатая сирень', primary: '#6a588f', secondary: '#3c3054', styleTag: 'classic' },
    { id: 'luna_skirt_wine', label: 'Винная', primary: '#4f1e31', secondary: '#290e19', styleTag: 'classic' },
    { id: 'luna_skirt_silver', label: 'Серебряная ночь', primary: '#8e8aa6', secondary: '#4d4a61', styleTag: 'silk' },
    { id: 'luna_skirt_indigo', label: 'Индиго', primary: '#232852', secondary: '#121530', styleTag: 'classic' },
    { id: 'luna_skirt_shorts', label: 'Шорты чёрн.', primary: '#221e2b', secondary: '#120f17', styleTag: 'sport', garmentType: 'shorts' },
    { id: 'luna_skirt_pants', label: 'Брюки чёрн.', primary: '#1e1b26', secondary: '#0e0c14', styleTag: 'classic', garmentType: 'pants' },
    { id: 'luna_skirt_long', label: 'Миди полночь', primary: '#362752', secondary: '#1d142e', styleTag: 'silk', garmentType: 'long_skirt' },
    { id: 'luna_skirt_wide', label: 'Палаццо графит', primary: '#2f2c3d', secondary: '#171521', styleTag: 'silk', garmentType: 'wide_pants' },
    { id: 'luna_skirt_none', label: 'Без низа', primary: '#dcb8be', secondary: '#ba8c96', hidden: true, styleTag: 'none', garmentType: 'none' },
  ],
  briefs: [
    { id: 'luna_brief_twilight', label: 'Сумерки кружево', primary: '#261a30', secondary: '#9b82c7', accent: '#cab8eb', styleTag: 'lace' },
    { id: 'luna_brief_black', label: 'Чёрный бархат', primary: '#17141f', secondary: '#4a3d66', accent: '#d6c8f5', styleTag: 'silk' },
    { id: 'luna_brief_wine', label: 'Бордовый шёлк', primary: '#591e34', secondary: '#a65373', accent: '#f0cad9', styleTag: 'lace' },
    { id: 'luna_brief_moon', label: 'Лунные', primary: '#e6dff5', secondary: '#5c4685', accent: '#a48cd9', styleTag: 'ribbon' },
    { id: 'luna_brief_amethyst', label: 'Аметист', primary: '#634399', secondary: '#c5b0ed', accent: '#ffffff', styleTag: 'silk' },
    { id: 'luna_brief_striped', label: 'Полоска луна', primary: '#2a223b', secondary: '#a490cf', accent: '#e0d6f7', styleTag: 'striped' },
    { id: 'luna_brief_emerald', label: 'Изумрудные', primary: '#1d403d', secondary: '#619e96', accent: '#c9f0ea', styleTag: 'lace' },
  ],
  stockings: [
    { id: 'luna_stk_black', label: 'Чёрные (ориг.)', primary: '#1c1726', secondary: '#b5a2e0', styleTag: 'striped' },
    { id: 'luna_stk_violet', label: 'Глубокий аметист', primary: '#3b295c', secondary: '#b8a0e6', styleTag: 'classic' },
    { id: 'luna_stk_moon', label: 'Серебристые', primary: '#cfc6e0', secondary: '#524275', styleTag: 'striped' },
    { id: 'luna_stk_wine', label: 'Бордовые', primary: '#3d1726', secondary: '#a6607a', styleTag: 'silk' },
    { id: 'luna_stk_sheer', label: 'Графит дымка', primary: '#2f2d3b', secondary: '#666080', styleTag: 'silk' },
    { id: 'luna_stk_indigo', label: 'Индиго', primary: '#1c2142', secondary: '#7382c4', styleTag: 'classic' },
    { id: 'luna_stk_none', label: 'Без чулок', primary: '#dcb8be', secondary: '#ba8c96', hidden: true, styleTag: 'none' },
  ],
  shoes: [
    { id: 'luna_shoe_twilight', label: 'Кеды сумерки', primary: '#352d47', secondary: '#b5a2e0', styleTag: 'classic' },
    { id: 'luna_shoe_black', label: 'Чёрные сапожки', primary: '#1a1624', secondary: '#6e608a', styleTag: 'silk' },
    { id: 'luna_shoe_moon', label: 'Лунные белые', primary: '#e8e2f5', secondary: '#4d3a73', styleTag: 'classic' },
    { id: 'luna_shoe_wine', label: 'Винные', primary: '#4a1b2c', secondary: '#c7a4b4', styleTag: 'classic' },
    { id: 'luna_shoe_silver', label: 'Серебро', primary: '#9e97b8', secondary: '#2f2740', styleTag: 'silk' },
    { id: 'luna_shoe_none', label: 'Босиком', primary: '#dcb8be', secondary: '#ba8c96', hidden: true, styleTag: 'none' },
  ],
  accessory: [
    { id: 'luna_acc_orig', label: 'Луна и серебро', primary: '#1e142c', secondary: '#e8e2fa', accent: '#cbb3ff', styleTag: 'classic' },
    { id: 'luna_acc_amethyst', label: 'Аметист звезда', primary: '#4a2b7a', secondary: '#d8c2ff', accent: '#ffffff', styleTag: 'silk' },
    { id: 'luna_acc_gold', label: 'Золотой месяц', primary: '#241a33', secondary: '#e6c675', accent: '#fff4c7', styleTag: 'classic' },
    { id: 'luna_acc_wine', label: 'Рубиновая ночь', primary: '#4d192b', secondary: '#e08ba6', accent: '#ffd6e2', styleTag: 'ribbon' },
    { id: 'luna_acc_ice', label: 'Ледяной свет', primary: '#1c2845', secondary: '#a8d1ff', accent: '#f0f7ff', styleTag: 'classic' },
    { id: 'luna_acc_none', label: 'Без аксессуаров', primary: '#3d3452', secondary: '#736591', hidden: true, styleTag: 'none' },
  ],
};

export const HANA_PRESETS: WardrobePreset[] = [
  {
    id: 'hana_preset_classic',
    label: 'Сакура утро',
    outfit: {
      top: 'hana_top_cream',
      bra: 'hana_bra_blush',
      skirt: 'hana_skirt_burgundy',
      briefs: 'hana_brief_blush',
      stockings: 'hana_stk_cream',
      shoes: 'hana_shoe_cream',
      accessory: 'hana_acc_orig',
    },
  },
  {
    id: 'hana_preset_berry',
    label: 'Спелая ягода',
    outfit: {
      top: 'hana_top_berry',
      bra: 'hana_bra_berry',
      skirt: 'hana_skirt_cream',
      briefs: 'hana_brief_berry',
      stockings: 'hana_stk_white',
      shoes: 'hana_shoe_berry',
      accessory: 'hana_acc_berry',
    },
  },
  {
    id: 'hana_preset_honey',
    label: 'Медовый пикник',
    outfit: {
      top: 'hana_top_honey',
      bra: 'hana_bra_gold',
      skirt: 'hana_skirt_apricot',
      briefs: 'hana_brief_gold',
      stockings: 'hana_stk_cream',
      shoes: 'hana_shoe_cocoa',
      accessory: 'hana_acc_gold',
    },
  },
  {
    id: 'hana_preset_matcha',
    label: 'Весна и матча',
    outfit: {
      top: 'hana_top_mint',
      bra: 'hana_bra_matcha',
      skirt: 'hana_skirt_sage',
      briefs: 'hana_brief_matcha',
      stockings: 'hana_stk_white',
      shoes: 'hana_shoe_white',
      accessory: 'hana_acc_matcha',
    },
  },
  {
    id: 'hana_preset_peach',
    label: 'Персиковый закат',
    outfit: {
      top: 'hana_top_blush',
      bra: 'hana_bra_peach',
      skirt: 'hana_skirt_rose',
      briefs: 'hana_brief_peach',
      stockings: 'hana_stk_blush',
      shoes: 'hana_shoe_pink',
      accessory: 'hana_acc_cream',
    },
  },
  {
    id: 'hana_preset_home',
    label: 'Домашний сет',
    outfit: {
      top: 'hana_top_none',
      bra: 'hana_bra_blush',
      skirt: 'hana_skirt_none',
      briefs: 'hana_brief_blush',
      stockings: 'hana_stk_white',
      shoes: 'hana_shoe_none',
      accessory: 'hana_acc_orig',
    },
  },
];

export const LUNA_PRESETS: WardrobePreset[] = [
  {
    id: 'luna_preset_classic',
    label: 'Лунные сумерки',
    outfit: {
      top: 'luna_top_twilight',
      bra: 'luna_bra_twilight',
      skirt: 'luna_skirt_twilight',
      briefs: 'luna_brief_twilight',
      stockings: 'luna_stk_black',
      shoes: 'luna_shoe_twilight',
      accessory: 'luna_acc_orig',
    },
  },
  {
    id: 'luna_preset_obsidian',
    label: 'Чёрный бархат',
    outfit: {
      top: 'luna_top_obsidian',
      bra: 'luna_bra_black',
      skirt: 'luna_skirt_black',
      briefs: 'luna_brief_black',
      stockings: 'luna_stk_sheer',
      shoes: 'luna_shoe_black',
      accessory: 'luna_acc_gold',
    },
  },
  {
    id: 'luna_preset_moonlight',
    label: 'Лунный свет',
    outfit: {
      top: 'luna_top_moon',
      bra: 'luna_bra_moon',
      skirt: 'luna_skirt_silver',
      briefs: 'luna_brief_moon',
      stockings: 'luna_stk_moon',
      shoes: 'luna_shoe_moon',
      accessory: 'luna_acc_ice',
    },
  },
  {
    id: 'luna_preset_wine',
    label: 'Ночное вино',
    outfit: {
      top: 'luna_top_wine',
      bra: 'luna_bra_wine',
      skirt: 'luna_skirt_wine',
      briefs: 'luna_brief_wine',
      stockings: 'luna_stk_wine',
      shoes: 'luna_shoe_wine',
      accessory: 'luna_acc_wine',
    },
  },
  {
    id: 'luna_preset_amethyst',
    label: 'Аметист',
    outfit: {
      top: 'luna_top_plum',
      bra: 'luna_bra_amethyst',
      skirt: 'luna_skirt_lavender',
      briefs: 'luna_brief_amethyst',
      stockings: 'luna_stk_violet',
      shoes: 'luna_shoe_silver',
      accessory: 'luna_acc_amethyst',
    },
  },
  {
    id: 'luna_preset_home',
    label: 'Домашний сет',
    outfit: {
      top: 'luna_top_none',
      bra: 'luna_bra_twilight',
      skirt: 'luna_skirt_none',
      briefs: 'luna_brief_twilight',
      stockings: 'luna_stk_black',
      shoes: 'luna_shoe_none',
      accessory: 'luna_acc_orig',
    },
  },
];

export function getWardrobeCatalog(char: WardrobeCharacterId) {
  switch (char) {
    case 'sara':
      return SARA_WARDROBE;
    case 'hana':
      return HANA_WARDROBE;
    case 'luna':
      return LUNA_WARDROBE;
    default:
      return YUKI_WARDROBE;
  }
}

export function getWardrobePresets(char: WardrobeCharacterId) {
  switch (char) {
    case 'sara':
      return SARA_PRESETS;
    case 'hana':
      return HANA_PRESETS;
    case 'luna':
      return LUNA_PRESETS;
    default:
      return YUKI_PRESETS;
  }
}

export function getDefaultOutfit(char: WardrobeCharacterId): WardrobeOutfit {
  return { ...getWardrobePresets(char)[0].outfit };
}

export function getOption(
  char: WardrobeCharacterId,
  slot: WardrobeSlot,
  id: string
): WardrobeOption {
  const list = getWardrobeCatalog(char)[slot];
  return list.find((o) => o.id === id) ?? list[0];
}

const STORAGE_KEY_PREFIX = 'yuki_companion_wardrobe_v1_';

export function loadSavedOutfit(char: WardrobeCharacterId): WardrobeOutfit {
  const fallback = getDefaultOutfit(char);
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PREFIX + char);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<WardrobeOutfit>;
    const catalog = getWardrobeCatalog(char);
    const out = { ...fallback };
    (Object.keys(catalog) as WardrobeSlot[]).forEach((slot) => {
      const val = parsed[slot];
      if (typeof val === 'string' && catalog[slot].some((o) => o.id === val)) {
        out[slot] = val;
      }
    });
    return out;
  } catch {
    return fallback;
  }
}

export function saveOutfit(char: WardrobeCharacterId, outfit: WardrobeOutfit) {
  try {
    localStorage.setItem(STORAGE_KEY_PREFIX + char, JSON.stringify(outfit));
  } catch {
    // Ignore storage quota issues
  }
}

// ---------------------------------------------------------------------------
// Live Three.js Wardrobe Application (non-destructive vertex-color recoloring)
// ---------------------------------------------------------------------------

interface CachedVertexData {
  orig: Float32Array;
  lum: Float32Array;
  meanLum: number;
  minLum: number;
  maxLum: number;
}

function getMeshColorCache(mesh: THREE.Mesh): CachedVertexData | null {
  const geo = mesh.geometry as THREE.BufferGeometry;
  const col = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!col) return null;
  if (mesh.userData.__wardrobeColorCache) {
    return mesh.userData.__wardrobeColorCache as CachedVertexData;
  }
  const orig = new Float32Array(col.array as Float32Array);
  const count = col.count;
  const lum = new Float32Array(count);
  let sum = 0;
  let minL = 1;
  let maxL = 0;
  for (let i = 0; i < count; i++) {
    const l = 0.2126 * orig[i * 3] + 0.7152 * orig[i * 3 + 1] + 0.0722 * orig[i * 3 + 2];
    lum[i] = l;
    sum += l;
    if (l < minL) minL = l;
    if (l > maxL) maxL = l;
  }
  const cached: CachedVertexData = {
    orig,
    lum,
    meanLum: Math.max(0.015, sum / Math.max(1, count)),
    minLum: minL,
    maxLum: maxL,
  };
  mesh.userData.__wardrobeColorCache = cached;
  return cached;
}

const _cPrimary = new THREE.Color();
const _cSecondary = new THREE.Color();
const _cTmp = new THREE.Color();

function recolorMesh(
  mesh: THREE.Mesh,
  primaryHex: string,
  secondaryHex: string,
  isDefault: boolean
) {
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const std = mat as THREE.MeshStandardMaterial;
  if (!std) return;

  const cache = getMeshColorCache(mesh);
  if (cache) {
    const geo = mesh.geometry as THREE.BufferGeometry;
    const col = geo.attributes.color as THREE.BufferAttribute;
    if (isDefault) {
      (col.array as Float32Array).set(cache.orig);
      col.needsUpdate = true;
      return;
    }
    _cPrimary.set(primaryHex);
    _cSecondary.set(secondaryHex);

    const arr = col.array as Float32Array;
    const span = Math.max(0.04, cache.maxLum - cache.minLum);
    for (let i = 0; i < col.count; i++) {
      const l = cache.lum[i];
      // Preserve crisp dark trim/edges vs main fabric shading
      const norm = (l - cache.minLum) / span;
      const shade = THREE.MathUtils.clamp(0.62 + 0.56 * norm, 0.52, 1.18);
      if (norm < 0.24) {
        _cTmp.copy(_cSecondary).multiplyScalar(0.86 + norm * 0.65);
      } else {
        _cTmp.copy(_cPrimary).multiplyScalar(shade);
      }
      arr[i * 3] = Math.min(1, _cTmp.r);
      arr[i * 3 + 1] = Math.min(1, _cTmp.g);
      arr[i * 3 + 2] = Math.min(1, _cTmp.b);
    }
    col.needsUpdate = true;
  } else {
    if (mesh.userData.__origMatColor === undefined) {
      mesh.userData.__origMatColor = std.color.getHex();
    }
    if (isDefault) {
      std.color.setHex(mesh.userData.__origMatColor as number);
    } else {
      std.color.set(primaryHex);
    }
  }
}

function tintSubtree(
  obj: THREE.Object3D,
  primaryHex: string,
  secondaryHex: string,
  isDefault: boolean
) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      recolorMesh(child as THREE.Mesh, primaryHex, secondaryHex, isDefault);
    }
  });
}

function makeYukiOptionalAccessories(rig: YukiRig): THREE.Group {
  const existing = rig.root.getObjectByName('__yuki_wardrobe_acc') as THREE.Group | undefined;
  if (existing) return existing;

  const root = new THREE.Group();
  root.name = '__yuki_wardrobe_acc';

  const makeBox = (w: number, h: number, d: number, hex: string, name: string) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0.08 })
    );
    m.name = name;
    return m;
  };

  // Choker ribbon + jewel anchored to spine/neck height
  const choker = new THREE.Group();
  choker.name = 'yuki_acc_choker';
  choker.position.set(0, 0.326, 0.0);
  const band = makeBox(0.118, 0.020, 0.116, '#9e8ee0', 'yuki_acc_band');
  const gem = makeBox(0.022, 0.022, 0.016, '#f4f0ff', 'yuki_acc_gem');
  gem.position.set(0, -0.008, 0.062);
  choker.add(band, gem);
  rig.spine.add(choker);

  // Small satin bow right at collar notch
  const bow = new THREE.Group();
  bow.name = 'yuki_acc_bow';
  bow.position.set(0, 0.256, 0.104);
  const bowL = makeBox(0.044, 0.028, 0.016, '#9e8ee0', 'yuki_acc_bow_l');
  bowL.position.set(-0.024, 0, 0);
  bowL.rotation.z = 0.24;
  const bowR = makeBox(0.044, 0.028, 0.016, '#9e8ee0', 'yuki_acc_bow_r');
  bowR.position.set(0.024, 0, 0);
  bowR.rotation.z = -0.24;
  const knot = makeBox(0.020, 0.020, 0.020, '#d8d0fa', 'yuki_acc_knot');
  bow.add(bowL, bowR, knot);
  rig.spine.add(bow);

  // Twin crossed temple hairpins on head
  const pins = new THREE.Group();
  pins.name = 'yuki_acc_pins';
  pins.position.set(0.118, 0.150, 0.154);
  const pin1 = makeBox(0.056, 0.011, 0.010, '#d8d0fa', 'yuki_acc_pin1');
  pin1.rotation.z = 0.26;
  const pin2 = makeBox(0.048, 0.010, 0.010, '#9e8ee0', 'yuki_acc_pin2');
  pin2.position.set(0.002, -0.016, 0.001);
  pin2.rotation.z = -0.22;
  pins.add(pin1, pin2);
  rig.head.add(pins);

  // Store refs on root userData for clean toggling/coloring
  root.userData = { choker, bow, pins, gem, band, bowL, bowR, knot, pin1, pin2 };
  rig.root.add(root);
  return root;
}

export interface ApplyWardrobeOptions {
  hideOuterForBra?: boolean;
  hideOuterForBriefs?: boolean;
}

export function applyWardrobeToRig(
  rig: YukiRig,
  char: WardrobeCharacterId,
  outfit: WardrobeOutfit,
  opts?: ApplyWardrobeOptions
) {
  const catalog = getWardrobeCatalog(char);
  const def = getDefaultOutfit(char);

  const top = getOption(char, 'top', outfit.top);
  const bra = getOption(char, 'bra', outfit.bra);
  const skirt = getOption(char, 'skirt', outfit.skirt);
  const briefs = getOption(char, 'briefs', outfit.briefs);
  const stockings = getOption(char, 'stockings', outfit.stockings);
  const shoes = getOption(char, 'shoes', outfit.shoes);
  const accessory = getOption(char, 'accessory', outfit.accessory);

  const topType = top.garmentType ?? (top.hidden ? 'none' : 'shirt');
  const bottomType = skirt.garmentType ?? (skirt.hidden ? 'none' : 'pleated');
  const topVisible = topType !== 'none' && !opts?.hideOuterForBra;
  const isDress = topVisible && topType === 'dress';
  const bottomVisible = bottomType !== 'none' && !opts?.hideOuterForBriefs && !isDress;

  // Toggle classic outer shirt + sleeves
  const showShirt = topVisible && topType === 'shirt';
  for (const obj of rig.partGroups.shirt) {
    obj.visible = showShirt;
    if (showShirt) {
      tintSubtree(obj, top.primary, top.secondary, top.id === def.top);
    }
  }
  for (const obj of rig.partGroups.sleeves) {
    obj.visible = showShirt;
    if (showShirt) {
      tintSubtree(obj, top.primary, top.secondary, top.id === def.top);
    }
  }

  // Toggle alternate 3D tops (sweater, hoodie, crop, cardigan, dress, blazer, tank)
  const topAltKeys: AltGarmentKey[] = ['sweater', 'hoodie', 'crop', 'cardigan', 'dress', 'blazer', 'tank'];
  for (const key of topAltKeys) {
    const show = key === 'dress' ? isDress && !opts?.hideOuterForBriefs : topVisible && topType === key;
    // Special case: dress bodice shows even when hideOuterForBriefs is on, skirt hides only when peeking briefs
    if (key === 'dress') {
      for (const obj of rig.altGarments?.dress ?? []) {
        const isSkirtPart = obj.name.includes('skirt');
        const vis = isDress && (!isSkirtPart || !opts?.hideOuterForBriefs);
        obj.visible = vis;
        if (vis) {
          tintSubtree(obj, top.primary, top.secondary, false);
        }
      }
      continue;
    }
    for (const obj of rig.altGarments?.[key] ?? []) {
      obj.visible = show;
      if (show) {
        tintSubtree(obj, top.primary, top.secondary, false);
      }
    }
  }

  // Toggle classic pleated skirt
  const showPleated = bottomVisible && bottomType === 'pleated';
  for (const obj of rig.partGroups.skirt) {
    obj.visible = showPleated;
    if (showPleated) {
      tintSubtree(obj, skirt.primary, skirt.secondary, skirt.id === def.skirt);
    }
  }

  // Toggle alternate 3D bottoms (shorts, pants, wide_pants, long_skirt)
  const botAltKeys: AltGarmentKey[] = ['shorts', 'pants', 'wide_pants', 'long_skirt'];
  for (const key of botAltKeys) {
    const show = bottomVisible && bottomType === key;
    for (const obj of rig.altGarments?.[key] ?? []) {
      obj.visible = show;
      if (show) {
        tintSubtree(obj, skirt.primary, skirt.secondary, false);
      }
    }
  }

  // Bra (always visible when top hidden or underneath)
  const braIsDef = bra.id === def.bra;
  for (const name of ['bra_fabric', 'bra_strap_l', 'bra_strap_r']) {
    const obj = rig.root.getObjectByName(name);
    if (!obj) continue;
    if (name === 'bra_fabric') {
      tintSubtree(obj, bra.primary, bra.secondary, braIsDef);
    } else {
      tintSubtree(obj, bra.accent ?? bra.secondary, bra.primary, braIsDef);
    }
  }
  for (const name of ['sora_bra_center_bow', 'hana_bra_center_bow', 'luna_bra_center_bow']) {
    const braBow = rig.root.getObjectByName(name);
    if (braBow) {
      tintSubtree(braBow, bra.accent ?? bra.secondary, bra.primary, braIsDef);
    }
  }

  // Briefs
  const briefsIsDef = briefs.id === def.briefs;
  for (const name of ['inner_shorts', 'inner_shorts_gusset']) {
    const obj = rig.root.getObjectByName(name);
    if (obj) {
      tintSubtree(obj, briefs.primary, briefs.secondary, briefsIsDef);
    }
  }
  for (const name of [
    'sora_brief_center_bow',
    'sora_brief_side_bow_l',
    'sora_brief_side_bow_r',
    'hana_brief_center_bow',
    'luna_brief_center_bow',
  ]) {
    const obj = rig.root.getObjectByName(name);
    if (obj) {
      tintSubtree(obj, briefs.accent ?? briefs.secondary, briefs.primary, briefsIsDef);
    }
  }

  // Stockings
  const stkIsDef = stockings.id === def.stockings;
  for (const obj of rig.partGroups.stockings) {
    obj.visible = !stockings.hidden;
    if (!stockings.hidden) {
      tintSubtree(obj, stockings.primary, stockings.secondary, stkIsDef);
    }
  }

  // Shoes
  const shoeIsDef = shoes.id === def.shoes;
  for (const obj of rig.partGroups.shoes) {
    obj.visible = !shoes.hidden;
    if (!shoes.hidden) {
      tintSubtree(obj, shoes.primary, shoes.secondary, shoeIsDef);
    }
  }

  // Accessories
  const accIsDef = accessory.id === def.accessory;
  const accVisible = !accessory.hidden;
  if (char === 'sara') {
    const accNames = ['sora_collar_bow', 'sora_choker', 'sora_choker_gem', 'sora_hairpins', 'sora_back_hair_bow'];
    for (const name of accNames) {
      const obj = rig.root.getObjectByName(name);
      if (!obj) continue;
      obj.visible = name === 'sora_collar_bow' ? accVisible && topVisible : accVisible;
      if (obj.visible) {
        const p = name === 'sora_choker_gem' ? (accessory.accent ?? accessory.secondary) : accessory.primary;
        const s = accessory.secondary;
        tintSubtree(obj, p, s, accIsDef);
      }
    }
  } else if (char === 'hana') {
    const accNames = ['hana_collar_bow', 'hana_hairpin', 'hana_twin_bow_l', 'hana_twin_bow_r'];
    for (const name of accNames) {
      const obj = rig.root.getObjectByName(name);
      if (!obj) continue;
      obj.visible = name === 'hana_collar_bow' ? accVisible && topVisible : accVisible;
      if (obj.visible) {
        const p = name === 'hana_hairpin' ? (accessory.secondary ?? accessory.primary) : accessory.primary;
        const s = name === 'hana_hairpin' ? (accessory.accent ?? accessory.secondary) : accessory.secondary;
        tintSubtree(obj, p, s, accIsDef);
      }
    }
  } else if (char === 'luna') {
    const accNames = ['luna_choker', 'luna_choker_gem', 'luna_crescent_pin'];
    for (const name of accNames) {
      const obj = rig.root.getObjectByName(name);
      if (!obj) continue;
      obj.visible = accVisible;
      if (obj.visible) {
        const p = name === 'luna_choker_gem'
          ? (accessory.accent ?? accessory.secondary)
          : name === 'luna_crescent_pin'
            ? (accessory.secondary ?? accessory.primary)
            : accessory.primary;
        tintSubtree(obj, p, accessory.secondary, accIsDef);
      }
    }
  } else {
    const holder = makeYukiOptionalAccessories(rig);
    const refs = holder.userData as Record<string, THREE.Object3D>;
    if (refs.choker && refs.bow && refs.pins) {
      refs.choker.visible = accVisible;
      refs.bow.visible = accVisible && topVisible;
      refs.pins.visible = accVisible;
      if (accVisible) {
        const p = accessory.primary;
        const s = accessory.secondary;
        const a = accessory.accent ?? accessory.secondary;
        for (const k of ['band', 'bowL', 'bowR', 'pin2']) {
          const m = refs[k] as THREE.Mesh;
          (m.material as THREE.MeshStandardMaterial).color.set(p);
        }
        for (const k of ['knot', 'pin1']) {
          const m = refs[k] as THREE.Mesh;
          (m.material as THREE.MeshStandardMaterial).color.set(s);
        }
        ((refs.gem as THREE.Mesh).material as THREE.MeshStandardMaterial).color.set(a);
      }
    }
  }

  // Keep lint happy if unused
  void catalog;
}

// ---------------------------------------------------------------------------
// 2-Block-Tall Minecraft Wardrobe Prop (1.0 x 2.0 x 0.72 m)
// ---------------------------------------------------------------------------

export function buildMinecraftWardrobeBlock(isSoftwareGl = false): THREE.Group {
  const g = new THREE.Group();
  g.name = 'minecraft_wardrobe_prop';

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xebe6ef, roughness: 0.76, metalness: 0.02 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x7f6556, roughness: 0.84, metalness: 0.02 });
  const panelMat = new THREE.MeshStandardMaterial({ color: 0xd9d2e5, roughness: 0.72, metalness: 0.02 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xc9ab6e, roughness: 0.35, metalness: 0.72 });
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x56433a, roughness: 0.90 });

  const cast = !isSoftwareGl;
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = cast;
    g.add(m);
    return m;
  };

  // Plinth base (y = 0 .. 0.12)
  addBox(0.96, 0.12, 0.70, 0, 0.06, 0, trimMat);
  // Main 2-block-tall cabinet carcass (y = 0.12 .. 1.90)
  addBox(0.94, 1.78, 0.64, 0, 1.01, -0.02, bodyMat);
  // Decorative top cornice (y = 1.90 .. 2.00)
  addBox(1.00, 0.10, 0.74, 0, 1.95, 0.01, trimMat);
  // Middle horizontal rail between lower & upper blocks (y = 1.00)
  addBox(0.96, 0.04, 0.66, 0, 1.00, 0.0, trimMat);

  // Side decorative recessed trim frames
  for (const sgn of [-1, 1]) {
    addBox(0.025, 1.62, 0.46, sgn * 0.475, 1.01, -0.02, panelMat);
  }

  // Twin front doors (flush at z = +0.31)
  for (const sgn of [-1, 1]) {
    const dx = sgn * 0.228;
    // Door leaf
    addBox(0.435, 1.72, 0.045, dx, 1.01, 0.31, bodyMat);
    // Upper recessed lavender panel
    addBox(0.32, 0.70, 0.018, dx, 1.44, 0.335, panelMat);
    // Lower recessed lavender panel
    addBox(0.32, 0.62, 0.018, dx, 0.54, 0.335, panelMat);
    // Brass vertical handles near center seam
    addBox(0.028, 0.16, 0.042, sgn * 0.055, 1.02, 0.352, handleMat);
  }

  // Center dark vertical seam between doors
  addBox(0.018, 1.72, 0.052, 0, 1.01, 0.312, seamMat);

  // Tiny decorative top crest plaque
  addBox(0.36, 0.055, 0.03, 0, 1.95, 0.382, handleMat);

  return g;
}
