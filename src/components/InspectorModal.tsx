/**
 * Clean modal inspector for Yuki's exported sculpted Fabric 1.20.1 rig binary
 * (`yuki_rig.bin`), base white texture, all 8 HD anime facial expression PNGs,
 * reference sheet, and generated Java/Gradle source files.
 */

import { useEffect, useMemo, useState } from 'react';
import { X, Download, Check, Copy } from 'lucide-react';
import { FACE_EXPRESSIONS, generateAllTextureCanvases } from '../mod/textureGen';
import {
  buildSculptedRigBinary,
  createSpawnEggCanvas,
  createWhiteTextureCanvas,
} from '../mod/rigExporter';
import { getModTextFiles } from '../mod/modFiles';

interface InspectorModalProps {
  open: boolean;
  onClose: () => void;
  onDownloadZip: () => void;
  downloading: boolean;
}

type InspectorTab = 'textures' | 'code' | 'concept';

export default function InspectorModal({
  open,
  onClose,
  onDownloadZip,
  downloading,
}: InspectorModalProps) {
  const [tab, setTab] = useState<InspectorTab>('textures');
  const [selectedPath, setSelectedPath] = useState(
    'src/main/java/com/yukicompanion/client/model/YukiEntityModel.java'
  );
  const [copied, setCopied] = useState(false);

  const files = useMemo(() => getModTextFiles(), []);
  const selectedFile = files.find((f) => f.path === selectedPath) ?? files[0];

  const textureUrls = useMemo(() => {
    if (!open || tab !== 'textures') return null;
    const { faces } = generateAllTextureCanvases();
    const faceUrls: Record<string, string> = {};
    for (const expr of FACE_EXPRESSIONS) {
      faceUrls[expr.id] = faces[expr.id].toDataURL('image/png');
    }
    const whiteUrl = createWhiteTextureCanvas().toDataURL('image/png');
    const eggUrl = createSpawnEggCanvas().toDataURL('image/png');
    const { bytes, stats } = buildSculptedRigBinary();
    const rigBlob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
      type: 'application/octet-stream',
    });
    return {
      white: whiteUrl,
      egg: eggUrl,
      rigStats: stats,
      rigBlob,
      faces: faceUrls,
    };
  }, [open, tab]);

  const handleDownloadRig = () => {
    if (!textureUrls) return;
    const url = URL.createObjectURL(textureUrls.rigBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'yuki_rig.bin';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked in sandboxed iframe — ignore silently
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-label="Текстуры и исходный код мода"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[86vh] flex flex-col rounded-2xl bg-[#14171f] border border-[#2a3140] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#252b38]">
          <div className="flex items-center gap-4 min-w-0">
            <h2 className="text-base font-semibold text-[#f3f6fb] whitespace-nowrap shrink-0">
              Текстуры и код мода
            </h2>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#1c212c]">
              {(
                [
                  ['textures', 'Текстуры'],
                  ['code', 'Файлы мода'],
                  ['concept', 'Концепт'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                    tab === id
                      ? 'bg-[#e8edf7] text-[#11141a]'
                      : 'text-[#9aa3b8] hover:text-[#f3f6fb]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onDownloadZip}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#e8edf7] hover:bg-white disabled:opacity-60 text-xs font-medium text-[#11141a] whitespace-nowrap shrink-0 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {downloading ? 'Сборка…' : 'Скачать .zip'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть"
              className="p-2 rounded-lg text-[#9aa3b8] hover:text-white hover:bg-[#232936] transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-5">
          {tab === 'textures' && textureUrls && (
            <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-6 items-start">
              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#f3f6fb]">Скульптурный риг мода</h3>
                  <p className="text-xs text-[#94a0b8] mt-0.5">
                    yuki_rig.bin · формат YKRG v1
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#0e1117] border border-[#232938] space-y-2.5 text-xs">
                  <div className="flex justify-between text-[#c7d0e2]">
                    <span className="text-[#8d98b0]">Кости / пряди волос</span>
                    <span className="font-mono">{textureUrls.rigStats.nodeCount} / {textureUrls.rigStats.hairStrandCount}</span>
                  </div>
                  <div className="flex justify-between text-[#c7d0e2]">
                    <span className="text-[#8d98b0]">Треугольников</span>
                    <span className="font-mono">{textureUrls.rigStats.triangleCount.toLocaleString('ru-RU')}</span>
                  </div>
                  <div className="flex justify-between text-[#c7d0e2]">
                    <span className="text-[#8d98b0]">Вершин ткани юбки</span>
                    <span className="font-mono">{textureUrls.rigStats.skirtVertexCount}</span>
                  </div>
                  <div className="flex justify-between text-[#c7d0e2]">
                    <span className="text-[#8d98b0]">Размер (сырой)</span>
                    <span className="font-mono">{(textureUrls.rigStats.byteLength / (1024 * 1024)).toFixed(2)} МБ</span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#1e2432]">
                    <span className="text-[#8d98b0]">Яйцо призыва (16×16)</span>
                    <img
                      src={textureUrls.egg}
                      alt="yuki_spawn_egg.png"
                      className="w-8 h-8 rounded bg-[#181c26] p-1 border border-[#323a4c] pixelated"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#8d98b0]">База vertex-цветов</span>
                    <img
                      src={textureUrls.white}
                      alt="yuki_white.png"
                      className="w-5 h-5 rounded border border-[#323a4c] pixelated"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={handleDownloadRig}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9eb8ff] hover:text-[#c4d5ff] transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Скачать yuki_rig.bin
                  </button>
                  <a
                    href={textureUrls.egg}
                    download="yuki_spawn_egg.png"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9eb8ff] hover:text-[#c4d5ff] transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Скачать yuki_spawn_egg.png
                  </a>
                  <a
                    href={textureUrls.white}
                    download="yuki_white.png"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9eb8ff] hover:text-[#c4d5ff] transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Скачать yuki_white.png
                  </a>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#f3f6fb]">Выражения лица</h3>
                  <p className="text-xs text-[#94a0b8] mt-0.5">
                    8 отдельных PNG-слоёв · 64×64 px HD
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {FACE_EXPRESSIONS.map((expr) => (
                    <div
                      key={expr.id}
                      className="p-3 rounded-xl bg-[#1a1f29] border border-[#262d3c] flex flex-col gap-2"
                    >
                      <div className="aspect-square rounded-lg bg-[#f0cfcc] p-2 flex items-center justify-center">
                        <img
                          src={textureUrls.faces[expr.id]}
                          alt={expr.label}
                          className="w-full h-full object-contain pixelated"
                        />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#f1f4f9]">{expr.label}</p>
                        <p className="text-[11px] text-[#8d98b0] font-mono truncate">
                          {expr.fileName}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'code' && (
            <div className="grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] gap-4 min-h-[54vh]">
              <nav className="flex flex-col gap-1 overflow-auto pr-1" aria-label="Файлы проекта">
                {files.map((f) => {
                  const shortName = f.path.split('/').pop() ?? f.path;
                  const active = f.path === selectedFile.path;
                  return (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => {
                        setSelectedPath(f.path);
                        setCopied(false);
                      }}
                      title={f.path}
                      className={`text-left px-3 py-2 rounded-lg text-xs transition cursor-pointer ${
                        active
                          ? 'bg-[#252c3b] text-[#f6f8fc] font-medium'
                          : 'text-[#9aa3b8] hover:bg-[#1b202b] hover:text-[#e5eaf4]'
                      }`}
                    >
                      <div className="truncate font-mono">{shortName}</div>
                      <div className="truncate text-[10px] text-[#6d778e] mt-0.5">{f.path}</div>
                    </button>
                  );
                })}
              </nav>

              <div className="flex flex-col rounded-xl bg-[#0e1117] border border-[#232938] overflow-hidden min-w-0">
                <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#1f2533]">
                  <span className="text-xs font-mono text-[#a6b2ca] truncate">
                    {selectedFile.path}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs text-[#c7d0e2] hover:text-white hover:bg-[#1f2533] transition whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Скопировано' : 'Копировать'}
                  </button>
                </div>
                <pre className="p-4 text-xs leading-relaxed text-[#d7dfef] overflow-auto max-h-[52vh] font-mono">
                  {selectedFile.content}
                </pre>
              </div>
            </div>
          )}

          {tab === 'concept' && (
            <div className="space-y-4">
              <div className="rounded-xl overflow-hidden bg-[#0e1117] border border-[#232938] p-2">
                <img
                  src="/assets/aistudio/white_companion_reference_tracing_board_cd488ef1.png"
                  alt="Референс-лист FRONT / SIDE / BACK"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto max-h-[60vh] object-contain mx-auto block rounded-lg"
                />
              </div>
              <p className="text-xs text-[#a4afc7] leading-relaxed">
                3D-модель в тест-сцене обрисована по пиксельным пропорциям листов FRONT / SIDE / BACK:
                многослойный лавандово-белый боб, приталенная рубашка с вырезом и скульптурным бюстом,
                сплошная бесшовная плиссированная мини-юбка из единой ткани (14 складок с физикой и
                коллизией бёдер), точёные ноги в чулках и массивные белые кроссовки.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
