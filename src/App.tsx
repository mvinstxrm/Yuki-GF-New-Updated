/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileCode2,
  Layers,
  RotateCcw,
  Shirt,
  Sword,
  User,
} from 'lucide-react';
import YukiViewport, {
  type AnimationId,
  type CameraPresetId,
  type CharacterId,
  type RefLayerMode,
} from './components/YukiViewport';
import InspectorModal from './components/InspectorModal';
import WardrobeModal from './components/WardrobeModal';
import {
  COMPANION_LIST,
  loadSavedOutfit,
  saveOutfit,
  type WardrobeCharacterId,
  type WardrobeOutfit,
} from './mod/wardrobe';
import { FACE_EXPRESSIONS, type FaceExpressionId } from './mod/textureGen';
import {
  DEFAULT_PART_VISIBILITY,
  MODEL_PART_META,
  type ModelPartId,
  type PartVisibilityMap,
} from './mod/sculptedRig';
import {
  DEFAULT_INTERACT_TUNING,
  type InteractionAnimId,
  type InteractionTuning,
  type InteractTuningMap,
} from './mod/physicsAndAnim';
import { exportModZip } from './mod/modFiles';

const ANIMATIONS: { id: AnimationId; label: string }[] = [
  { id: 'idle', label: 'Покой' },
  { id: 'walk', label: 'Ходьба' },
  { id: 'run', label: 'Бег' },
  { id: 'attack', label: 'Атака' },
  { id: 'sit', label: 'Сидит' },
  { id: 'wave', label: 'Привет' },
  { id: 'jump', label: 'Прыжок' },
  { id: 'twirl', label: 'Кружение' },
  { id: 'takeoff_shoes', label: 'Разувание' },
  { id: 'takeoff_stockings', label: 'Снять чулки' },
  { id: 'hug', label: 'Обнять' },
  { id: 'headpat', label: 'Гладить' },
  { id: 'spank', label: 'Шлёпнуть' },
  { id: 'squeeze', label: 'Жмякать' },
  { id: 'thigh_stroke', label: 'По бедру' },
  { id: 'bed_sleep', label: 'Сон (на спине)' },
];

const isInteractionAnim = (id: AnimationId): id is InteractionAnimId =>
  id === 'hug' || id === 'headpat' || id === 'spank' || id === 'squeeze' || id === 'thigh_stroke';

type TuningFieldSpec = {
  key: keyof InteractionTuning;
  label: string;
  step: number;
  min: number;
  max: number;
  unit?: string;
};

const INTERACT_TUNING_SPECS: Record<InteractionAnimId, TuningFieldSpec[]> = {
  hug: [
    { key: 'dist', label: 'Дистанция', step: 0.02, min: 0.2, max: 1.1, unit: 'м' },
    { key: 'armPitch', label: 'Руки (высота)', step: 0.04, min: -2.6, max: 0.2 },
    { key: 'armYaw', label: 'Руки (свед.)', step: 0.02, min: 0.0, max: 0.9 },
    { key: 'bodyPitch', label: 'Наклон игрока', step: 0.02, min: -0.2, max: 0.6 },
    { key: 'girlLean', label: 'Наклон девушки', step: 0.02, min: -0.1, max: 0.8 },
  ],
  headpat: [
    { key: 'dist', label: 'Дистанция', step: 0.02, min: 0.2, max: 1.1, unit: 'м' },
    { key: 'armPitch', label: 'Рука (высота)', step: 0.04, min: -3.0, max: -1.2 },
    { key: 'armYaw', label: 'Рука (вбок)', step: 0.02, min: -0.8, max: 0.8 },
    { key: 'armRoll', label: 'Рука (крен)', step: 0.02, min: -0.8, max: 0.8 },
    { key: 'bodyPitch', label: 'Наклон игрока', step: 0.02, min: -0.2, max: 0.6 },
    { key: 'girlLean', label: 'Наклон девушки', step: 0.02, min: -0.1, max: 0.8 },
  ],
  spank: [
    { key: 'dist', label: 'Дистанция', step: 0.02, min: 0.2, max: 1.1, unit: 'м' },
    { key: 'girlLean', label: 'Наклон девушки', step: 0.04, min: 0.0, max: 1.1 },
    { key: 'armPitch', label: 'Рука (высота)', step: 0.04, min: -1.5, max: 0.2 },
    { key: 'armYaw', label: 'Рука (свед.)', step: 0.02, min: -1.0, max: 0.6 },
    { key: 'bodyPitch', label: 'Наклон игрока', step: 0.02, min: -0.2, max: 0.6 },
  ],
  squeeze: [
    { key: 'dist', label: 'Дистанция', step: 0.02, min: 0.25, max: 1.1, unit: 'м' },
    { key: 'armPitch', label: 'Руки (высота)', step: 0.02, min: -2.2, max: -0.6 },
    { key: 'armYaw', label: 'Руки (свед.)', step: 0.02, min: 0.0, max: 0.9 },
    { key: 'armRoll', label: 'Руки (наклон)', step: 0.02, min: -0.6, max: 0.6 },
    { key: 'bodyPitch', label: 'Наклон игрока', step: 0.02, min: -0.2, max: 0.6 },
  ],
  thigh_stroke: [
    { key: 'dist', label: 'Дистанция', step: 0.02, min: 0.5, max: 1.15, unit: 'м' },
    { key: 'armPitch', label: 'Рука (высота)', step: 0.02, min: -1.45, max: -0.6 },
    { key: 'armYaw', label: 'Рука (вбок)', step: 0.02, min: -0.5, max: 0.1 },
    { key: 'armRoll', label: 'Рука (крен)', step: 0.02, min: -0.3, max: 0.3 },
    { key: 'bodyPitch', label: 'Наклон игрока', step: 0.02, min: -0.05, max: 0.55 },
    { key: 'girlLean', label: 'Наклон девушки', step: 0.02, min: -0.1, max: 0.4 },
  ],
};

const CAMERA_PRESETS: { id: CameraPresetId; label: string }[] = [
  { id: 'full', label: 'Спереди' },
  { id: 'side', label: 'Сбоку' },
  { id: 'back', label: 'Сзади' },
  { id: 'face', label: 'Лицо крупно' },
];

type DockTab = 'anim' | 'face' | 'parts' | 'physics' | 'camera';

export default function App() {
  const [character, setCharacter] = useState<CharacterId>('yuki');
  const [animation, setAnimation] = useState<AnimationId>('idle');
  const [expression, setExpression] = useState<FaceExpressionId | 'auto'>('auto');
  const [autoBlink, setAutoBlink] = useState(true);
  const [holdSword, setHoldSword] = useState(false);
  const [windStrength, setWindStrength] = useState(0.35);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('full');
  const [blinkTrigger, setBlinkTrigger] = useState(0);
  const [showRefOverlay, setShowRefOverlay] = useState(false);
  const [refLayer, setRefLayer] = useState<RefLayerMode>('front');
  const [refOpacity, setRefOpacity] = useState(0.44);
  const [explodeAmount, setExplodeAmount] = useState(0);
  const [partVisibility, setPartVisibility] = useState<PartVisibilityMap>(
    DEFAULT_PART_VISIBILITY
  );
  const [showSteve, setShowSteve] = useState(false);
  const [steveAngleDeg, setSteveAngleDeg] = useState(28);
  const [steveDist, setSteveDist] = useState(1.25);
  const [steveOrbit, setSteveOrbit] = useState(false);
  const [interactTuning, setInteractTuning] = useState<InteractTuningMap>(() => ({
    hug: { ...DEFAULT_INTERACT_TUNING.hug },
    headpat: { ...DEFAULT_INTERACT_TUNING.headpat },
    spank: { ...DEFAULT_INTERACT_TUNING.spank },
    squeeze: { ...DEFAULT_INTERACT_TUNING.squeeze },
    thigh_stroke: { ...DEFAULT_INTERACT_TUNING.thigh_stroke },
  }));

  const stepInteractTuning = (
    mode: InteractionAnimId,
    spec: TuningFieldSpec,
    dir: -1 | 1
  ) => {
    setInteractTuning((prev) => {
      const nextVal = Math.round(
        Math.min(spec.max, Math.max(spec.min, prev[mode][spec.key] + dir * spec.step)) * 100
      ) / 100;
      return { ...prev, [mode]: { ...prev[mode], [spec.key]: nextVal } };
    });
  };

  const resetInteractTuning = (mode: InteractionAnimId) => {
    setInteractTuning((prev) => ({
      ...prev,
      [mode]: { ...DEFAULT_INTERACT_TUNING[mode] },
    }));
  };

  const [dockTab, setDockTab] = useState<DockTab>('anim');
  const [dockOpen, setDockOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [showWardrobeProp, setShowWardrobeProp] = useState(false);
  const [outfits, setOutfits] = useState<Record<WardrobeCharacterId, WardrobeOutfit>>(() => ({
    yuki: loadSavedOutfit('yuki'),
    sara: loadSavedOutfit('sara'),
    hana: loadSavedOutfit('hana'),
    luna: loadSavedOutfit('luna'),
  }));
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const handleOutfitChange = (char: WardrobeCharacterId, next: WardrobeOutfit) => {
    setOutfits((prev) => ({ ...prev, [char]: next }));
    saveOutfit(char, next);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H' || e.key === 'р' || e.key === 'Р') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const togglePart = (id: ModelPartId) => {
    setPartVisibility((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isolatePart = (id: ModelPartId) => {
    const onlyThis = MODEL_PART_META.every((m) =>
      m.id === id ? partVisibility[m.id] : !partVisibility[m.id]
    );
    if (onlyThis) {
      setPartVisibility({ ...DEFAULT_PART_VISIBILITY });
    } else {
      const next = { ...DEFAULT_PART_VISIBILITY };
      for (const m of MODEL_PART_META) {
        next[m.id] = m.id === id;
      }
      setPartVisibility(next);
    }
  };

  const resetParts = () => {
    setPartVisibility({ ...DEFAULT_PART_VISIBILITY });
    setExplodeAmount(0);
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    setDownloadError(null);
    try {
      const blob = await exportModZip();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'yuki-companion-fabric-1.20.1-v1.7.2.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      setDownloadError('Не удалось собрать архив.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#222531] select-none">
      {/* Full-viewport unobstructed 3D test scene */}
      <YukiViewport
        character={character}
        animation={animation}
        expression={expression}
        autoBlink={autoBlink}
        holdSword={holdSword}
        windStrength={windStrength}
        cameraPreset={cameraPreset}
        blinkTrigger={blinkTrigger}
        showRefOverlay={showRefOverlay}
        refLayer={refLayer}
        refOpacity={refOpacity}
        explodeAmount={explodeAmount}
        partVisibility={partVisibility}
        showSteve={showSteve}
        steveAngleDeg={steveAngleDeg}
        steveDist={steveDist}
        steveOrbit={steveOrbit}
        outfit={outfits[character === 'sora' ? 'sara' : character]}
        showWardrobeProp={showWardrobeProp}
        interactTuning={interactTuning}
      />

      {/* Non-overlapping responsive top header bar */}
      <header className="pointer-events-none absolute top-3 inset-x-3 sm:top-5 sm:inset-x-6 z-20 flex items-start justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 min-w-0 flex-wrap">
          <div className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-[#11151e]/86 border border-white/10 text-[#f3f6fb] min-w-0">
            <h1 className="text-xs sm:text-base font-semibold tracking-tight leading-tight whitespace-nowrap truncate">
              {character === 'sora'
                ? 'Sarah Companion'
                : character === 'hana'
                  ? 'Hana Companion'
                  : character === 'luna'
                    ? 'Luna Companion'
                    : 'Yuki Companion'}
            </h1>
            <p className="hidden sm:block text-[11px] text-[#b4bfd6] leading-tight mt-0.5 whitespace-nowrap">
              {(() => {
                const wc: WardrobeCharacterId = character === 'sora' ? 'sara' : character;
                const m = COMPANION_LIST.find((c) => c.id === wc) ?? COMPANION_LIST[0];
                return `${m.name} · ${m.theme} · ${m.heightLabel} · Fabric 1.20.1`;
              })()}
            </p>
          </div>
          <div
            role="group"
            aria-label="Выбор персонажа"
            className="flex items-center gap-1 p-1 rounded-xl bg-[#11151e]/86 border border-white/10 shrink-0"
          >
            {COMPANION_LIST.map((c) => {
              const charKey: CharacterId = c.id === 'sara' ? 'sora' : c.id;
              const isActive = character === charKey;
              const activeClass =
                c.id === 'hana'
                  ? 'bg-[#f7b2be] text-[#2b0f18]'
                  : c.id === 'luna'
                    ? 'bg-[#b9a0f0] text-[#140d26]'
                    : c.id === 'sara'
                      ? 'bg-[#9bc6ff] text-[#0b1628]'
                      : 'bg-[#9bb6ff] text-[#0d1220]';
              return (
                <button
                  key={c.id}
                  type="button"
                  title={`${c.name} (${c.heightLabel}) — ${c.figure}`}
                  onClick={() => setCharacter(charKey)}
                  className={`px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                    isActive ? activeClass : 'text-[#aeb9d2] hover:text-white'
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setWardrobeOpen(true)}
            title="Открыть шкафчик (гардероб)"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-[#273252]/95 hover:bg-[#334169] border border-[#9bb6ff]/40 text-xs font-medium text-[#f2f6ff] whitespace-nowrap shrink-0 transition cursor-pointer"
          >
            <Shirt className="w-3.5 h-3.5 text-[#9bb6ff]" />
            <span className="hidden sm:inline">Шкафчик</span>
          </button>
          <button
            type="button"
            onClick={() => setInspectorOpen(true)}
            title="Референс и код"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-[#11151e]/86 hover:bg-[#191f2c] border border-white/10 text-xs font-medium text-[#e7ecf6] whitespace-nowrap shrink-0 transition cursor-pointer"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Референс и код</span>
            <span className="sm:hidden">Код</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={downloading}
            title="Скачать мод (.zip)"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#f3f6fb] hover:bg-white disabled:opacity-70 text-xs font-semibold text-[#11151e] shadow-lg whitespace-nowrap shrink-0 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{downloading ? 'Сборка…' : 'Скачать мод (.zip)'}</span>
            <span className="sm:hidden">{downloading ? '…' : '.zip'}</span>
          </button>
        </div>
      </header>

      {downloadError && (
        <div className="absolute top-16 right-4 sm:right-6 z-20 px-3 py-1.5 rounded-lg bg-[#3b191d] border border-[#6e2c33] text-xs text-[#ffd7dc]">
          {downloadError}
        </div>
      )}

      {/* Subtle collapsible bottom control dock */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94vw] w-fit">
        <button
          type="button"
          onClick={() => setDockOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#11151e]/90 border border-b-0 border-white/12 text-[11px] font-medium text-[#cfd7e8] hover:text-white transition whitespace-nowrap cursor-pointer"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              Скрыть панель
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              Показать панель
            </>
          )}
        </button>

        {dockOpen && (
          <div className="w-full max-w-[940px] rounded-2xl rounded-t-none sm:rounded-t-2xl bg-[#11151e]/94 border border-white/12 shadow-2xl px-3.5 py-3 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
              <div className="flex items-center gap-1 bg-[#1b212f] p-1 rounded-lg">
                {(
                  [
                    ['anim', 'Анимации'],
                    ['face', 'Мимика'],
                    ['parts', 'Части'],
                    ['physics', 'Физика'],
                    ['camera', 'Камера'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDockTab(id)}
                    className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                      dockTab === id
                        ? 'bg-[#e8edf7] text-[#11151e]'
                        : 'text-[#9aa5be] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {character === 'yuki' && (
                  <button
                    type="button"
                    onClick={() => setShowRefOverlay((prev) => !prev)}
                    title="Наложить фото референса 1:1 (Спереди / Сбоку / Сзади / Лицо)"
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition cursor-pointer ${
                      showRefOverlay
                        ? 'bg-[#2a3347] border-[#5f78ab] text-white'
                        : 'bg-transparent border-white/12 text-[#b6c0d6] hover:text-white'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Референс 1:1
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowWardrobeProp((prev) => !prev)}
                  title="Показать модель шкафчика (2 блока) в сцене"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition cursor-pointer ${
                    showWardrobeProp
                      ? 'bg-[#2a3347] border-[#5f78ab] text-white'
                      : 'bg-transparent border-white/12 text-[#b6c0d6] hover:text-white'
                  }`}
                >
                  <Shirt className="w-3.5 h-3.5" />
                  Шкаф (2 бл.)
                </button>
                <button
                  type="button"
                  onClick={() => setShowSteve((prev) => !prev)}
                  title="Показать Стива из Minecraft (Юки следит за ним головой)"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition cursor-pointer ${
                    showSteve || isInteractionAnim(animation)
                      ? 'bg-[#2a3347] border-[#5f78ab] text-white'
                      : 'bg-transparent border-white/12 text-[#b6c0d6] hover:text-white'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  Стив
                </button>
                <button
                  type="button"
                  onClick={() => setHoldSword((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition cursor-pointer ${
                    holdSword
                      ? 'bg-[#2a3347] border-[#5f78ab] text-white'
                      : 'bg-transparent border-white/12 text-[#b6c0d6] hover:text-white'
                  }`}
                >
                  <Sword className="w-3.5 h-3.5" />
                  Меч
                </button>
                <button
                  type="button"
                  onClick={() => setAutoBlink((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition cursor-pointer ${
                    autoBlink
                      ? 'bg-[#2a3347] border-[#5f78ab] text-white'
                      : 'bg-transparent border-white/12 text-[#b6c0d6] hover:text-white'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Авто-моргание
                </button>
                <button
                  type="button"
                  onClick={() => setBlinkTrigger((n) => n + 1)}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#1e2534] hover:bg-[#2a3347] text-[#e5ebf7] border border-white/10 whitespace-nowrap shrink-0 transition cursor-pointer"
                >
                  Моргнуть
                </button>
              </div>
            </div>

            {isInteractionAnim(animation) && (
              <div className="flex flex-col gap-1.5 pb-2 border-b border-white/10 text-[11px] text-[#cfd7e8]">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <span className="font-semibold text-[#9bb6ff]">
                    Подгонка: {ANIMATIONS.find((a) => a.id === animation)?.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => resetInteractTuning(animation)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1b212f] hover:bg-[#2a3347] text-[#b6c0d6] hover:text-white transition cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Сброс
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {INTERACT_TUNING_SPECS[animation].map((spec) => {
                    const val = interactTuning[animation][spec.key];
                    return (
                      <div
                        key={spec.key}
                        className="flex items-center gap-1 bg-[#181e2b] border border-white/10 rounded-lg px-1.5 py-1 whitespace-nowrap"
                      >
                        <span className="text-[#b6c0d6] mr-0.5">{spec.label}</span>
                        <button
                          type="button"
                          onClick={() => stepInteractTuning(animation, spec, -1)}
                          aria-label={`Уменьшить ${spec.label}`}
                          className="w-7 h-7 flex items-center justify-center rounded-md bg-[#242d40] hover:bg-[#32405c] active:bg-[#3f5073] text-white text-base font-bold leading-none cursor-pointer transition select-none"
                        >
                          −
                        </button>
                        <span className="font-mono tabular-nums font-semibold text-[#f3f6fb] min-w-[46px] text-center">
                          {val.toFixed(2)}
                          {spec.unit ? ` ${spec.unit}` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => stepInteractTuning(animation, spec, 1)}
                          aria-label={`Увеличить ${spec.label}`}
                          className="w-7 h-7 flex items-center justify-center rounded-md bg-[#242d40] hover:bg-[#32405c] active:bg-[#3f5073] text-white text-base font-bold leading-none cursor-pointer transition select-none"
                        >
                          +
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {showSteve && !isInteractionAnim(animation) && (
              <div className="flex flex-wrap items-center justify-center gap-3 pb-2 border-b border-white/10 text-[11px] text-[#cfd7e8]">
                <button
                  type="button"
                  onClick={() => setSteveOrbit((v) => !v)}
                  className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap cursor-pointer transition ${
                    steveOrbit
                      ? 'bg-[#9bb6ff] text-[#0d1220]'
                      : 'bg-[#1b212f] text-[#b6c0d6] hover:text-white'
                  }`}
                >
                  {steveOrbit ? 'Остановить обход' : 'Обойти Юки'}
                </button>
                <label className="flex items-center gap-1.5 whitespace-nowrap">
                  <span>Угол</span>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={2}
                    value={steveAngleDeg}
                    onChange={(e) => {
                      setSteveOrbit(false);
                      setSteveAngleDeg(Number(e.target.value));
                    }}
                    className="w-20 accent-[#9bb6ff] cursor-pointer"
                  />
                  <span className="font-mono tabular-nums w-8 text-right text-[#9bb6ff]">
                    {steveAngleDeg}°
                  </span>
                </label>
                <label className="flex items-center gap-1.5 whitespace-nowrap">
                  <span>Дистанция</span>
                  <input
                    type="range"
                    min={0.55}
                    max={3.0}
                    step={0.05}
                    value={steveDist}
                    onChange={(e) => setSteveDist(Number(e.target.value))}
                    className="w-20 accent-[#9bb6ff] cursor-pointer"
                  />
                  <span className="font-mono tabular-nums w-9 text-right text-[#9bb6ff]">
                    {steveDist.toFixed(1)} м
                  </span>
                </label>
              </div>
            )}

            {character === 'yuki' && showRefOverlay && (
              <div className="flex flex-wrap items-center justify-center gap-2.5 pb-2 border-b border-white/10 text-xs text-[#cfd7e8]">
                <div className="flex items-center gap-1 bg-[#1b212f] p-0.5 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setRefLayer('front')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer transition ${
                      refLayer === 'front'
                        ? 'bg-[#9bb6ff] text-[#0d1220]'
                        : 'text-[#9aa5be] hover:text-white'
                    }`}
                  >
                    Перед моделью
                  </button>
                  <button
                    type="button"
                    onClick={() => setRefLayer('back')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer transition ${
                      refLayer === 'back'
                        ? 'bg-[#9bb6ff] text-[#0d1220]'
                        : 'text-[#9aa5be] hover:text-white'
                    }`}
                  >
                    За моделью
                  </button>
                </div>
                <label className="flex items-center gap-2 whitespace-nowrap text-[11px]">
                  <span>Прозрачность</span>
                  <input
                    type="range"
                    min={0.1}
                    max={0.9}
                    step={0.02}
                    value={refOpacity}
                    onChange={(e) => setRefOpacity(Number(e.target.value))}
                    className="w-24 accent-[#9bb6ff] cursor-pointer"
                  />
                  <span className="font-mono tabular-nums w-8 text-right text-[#9bb6ff]">
                    {Math.round(refOpacity * 100)}%
                  </span>
                </label>
                <span className="text-[11px] text-[#8893ab] whitespace-nowrap">
                  {cameraPreset === 'face'
                    ? 'Ракурс: Лицо крупно'
                    : cameraPreset === 'side'
                      ? 'Ракурс: Сбоку'
                      : cameraPreset === 'back'
                        ? 'Ракурс: Сзади'
                        : 'Ракурс: Спереди'}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-1.5 min-h-[30px]">
              {dockTab === 'anim' &&
                ANIMATIONS.map((a) => {
                  const active = animation === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setAnimation(a.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                        active
                          ? 'bg-[#9bb6ff] text-[#0d1220]'
                          : 'bg-[#1a202d] text-[#cdd5e6] hover:bg-[#252d3f] hover:text-white'
                      }`}
                    >
                      {a.label}
                    </button>
                  );
                })}

              {dockTab === 'face' && (
                <>
                  <button
                    type="button"
                    onClick={() => setExpression('auto')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                      expression === 'auto'
                        ? 'bg-[#9bb6ff] text-[#0d1220]'
                        : 'bg-[#1a202d] text-[#cdd5e6] hover:bg-[#252d3f] hover:text-white'
                    }`}
                  >
                    Авто
                  </button>
                  {FACE_EXPRESSIONS.map((f) => {
                    const active = expression === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        title={f.hint}
                        onClick={() => setExpression(f.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                          active
                            ? 'bg-[#9bb6ff] text-[#0d1220]'
                            : 'bg-[#1a202d] text-[#cdd5e6] hover:bg-[#252d3f] hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </>
              )}

              {dockTab === 'parts' && (
                <div className="flex flex-col items-center gap-2 w-full">
                  <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[#cfd7e8]">
                    <label className="flex items-center gap-2 whitespace-nowrap">
                      <span>Разнести детали</span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={explodeAmount}
                        onChange={(e) => setExplodeAmount(Number(e.target.value))}
                        className="w-32 accent-[#9bb6ff] cursor-pointer"
                      />
                      <span className="font-mono tabular-nums w-9 text-right text-[#9bb6ff]">
                        {Math.round(explodeAmount * 100)}%
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={resetParts}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1e2534] hover:bg-[#2a3347] border border-white/10 text-[11px] font-medium text-[#e5ebf7] whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Собрать всё
                    </button>
                    <span className="text-[11px] text-[#8893ab] whitespace-nowrap">
                      Клик — скрыть/показать · двойной клик — изолировать деталь
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {MODEL_PART_META.map((p) => {
                      const on = partVisibility[p.id];
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => togglePart(p.id)}
                          onDoubleClick={() => isolatePart(p.id)}
                          title="Клик — вкл/выкл, двойной клик — изолировать"
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                            on
                              ? 'bg-[#9bb6ff] text-[#0d1220]'
                              : 'bg-[#1a202d] text-[#6d778e] line-through hover:bg-[#252d3f] hover:text-white'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {dockTab === 'physics' && (
                <div className="flex flex-wrap items-center justify-center gap-4 px-2 py-0.5 text-xs text-[#cfd7e8]">
                  <label className="flex items-center gap-2.5 whitespace-nowrap">
                    <span>Ветер на юбку и волосы</span>
                    <input
                      type="range"
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={windStrength}
                      onChange={(e) => setWindStrength(Number(e.target.value))}
                      className="w-32 accent-[#9bb6ff] cursor-pointer"
                    />
                    <span className="font-mono tabular-nums w-9 text-right text-[#9bb6ff]">
                      {Math.round(windStrength * 100)}%
                    </span>
                  </label>
                  <span className="text-[#8893ab] whitespace-nowrap">
                    Иерархическая инерция суставов · коллизия бёдер активна
                  </span>
                </div>
              )}

              {dockTab === 'camera' &&
                CAMERA_PRESETS.map((c) => {
                  const active = cameraPreset === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCameraPreset(c.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                        active
                          ? 'bg-[#9bb6ff] text-[#0d1220]'
                          : 'bg-[#1a202d] text-[#cdd5e6] hover:bg-[#252d3f] hover:text-white'
                      }`}
                    >
                      {c.label}
                    </button>
                  );
                })}
            </div>
          </div>
        )}
      </div>

      <InspectorModal
        open={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        onDownloadZip={handleDownloadZip}
        downloading={downloading}
      />

      <WardrobeModal
        open={wardrobeOpen}
        character={character === 'sora' ? 'sara' : character}
        onSelectCharacter={(c) => setCharacter(c === 'sara' ? 'sora' : c)}
        outfits={outfits}
        onChangeOutfit={handleOutfitChange}
        onClose={() => setWardrobeOpen(false)}
      />
    </main>
  );
}
