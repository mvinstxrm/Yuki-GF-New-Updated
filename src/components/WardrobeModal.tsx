import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Check, Eye, EyeOff, RotateCcw, X } from 'lucide-react';
import {
  COMPANION_LIST,
  WARDROBE_TABS,
  applyWardrobeToRig,
  getDefaultOutfit,
  getOption,
  getWardrobeCatalog,
  getWardrobePresets,
  type WardrobeCharacterId,
  type WardrobeOption,
  type WardrobeOutfit,
  type WardrobeSlot,
  type WardrobeTab,
} from '../mod/wardrobe';
import {
  buildSculptedHanaRig,
  buildSculptedLunaRig,
  buildSculptedSoraRig,
  buildSculptedYukiRig,
  type YukiRig,
} from '../mod/sculptedRig';
import { generateAllTextureCanvases } from '../mod/textureGen';
import { generateSoraFaceCanvases } from '../mod/soraTextures';
import { generateHanaFaceCanvases } from '../mod/hanaTextures';
import { generateLunaFaceCanvases } from '../mod/lunaTextures';

export interface WardrobeModalProps {
  open: boolean;
  character: WardrobeCharacterId;
  onSelectCharacter: (char: WardrobeCharacterId) => void;
  outfits: Record<WardrobeCharacterId, WardrobeOutfit>;
  onChangeOutfit: (char: WardrobeCharacterId, outfit: WardrobeOutfit) => void;
  onClose: () => void;
}

const isSoftwareGl = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

function OptionPreviewSvg({ slot, opt }: { slot: WardrobeSlot; opt: WardrobeOption }) {
  if (opt.hidden) {
    return (
      <svg viewBox="0 0 64 56" className="w-12 h-11" aria-hidden="true">
        <circle cx="32" cy="28" r="18" fill="none" stroke="#64708f" strokeWidth="2.5" strokeDasharray="4 3" />
        <line x1="19" y1="41" x2="45" y2="15" stroke="#8f9bbd" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  const p = opt.primary;
  const s = opt.secondary;
  const a = opt.accent ?? s;
  const isLace = opt.styleTag === 'lace';
  const isSport = opt.styleTag === 'sport';
  const isRibbon = opt.styleTag === 'ribbon';
  const isStriped = opt.styleTag === 'striped';

  if (slot === 'top') {
    const gt = opt.garmentType ?? 'shirt';
    if (gt === 'sweater') {
      return (
        <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
          <rect x="25" y="6" width="14" height="7" rx="2.5" fill={s} />
          <path
            d="M21 11 L9 24 L14 34 L20 27 L20 48 L44 48 L44 27 L50 34 L55 24 L43 11 Z"
            fill={p}
            stroke={s}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <line x1="20" y1="43" x2="44" y2="43" stroke={s} strokeWidth="2.2" />
          <line x1="27" y1="15" x2="27" y2="43" stroke={s} strokeWidth="1" strokeDasharray="3 2" opacity="0.55" />
          <line x1="37" y1="15" x2="37" y2="43" stroke={s} strokeWidth="1" strokeDasharray="3 2" opacity="0.55" />
        </svg>
      );
    }
    if (gt === 'hoodie') {
      return (
        <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
          <path d="M21 13 C23 5, 41 5, 43 13" fill={s} opacity="0.85" />
          <path
            d="M20 11 L8 25 L13 35 L19 28 L19 48 L45 48 L45 28 L51 35 L56 25 L44 11 Z"
            fill={p}
            stroke={s}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M23 36 L41 36 L43 44 L21 44 Z" fill={s} opacity="0.38" stroke={s} strokeWidth="1.2" />
          <line x1="29" y1="14" x2="29" y2="27" stroke="#f5f1ea" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="35" y1="14" x2="35" y2="27" stroke="#f5f1ea" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    }
    if (gt === 'crop') {
      return (
        <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
          <path
            d="M19 13 L11 20 L16 26 L21 22 L21 35 L43 35 L43 22 L48 26 L53 20 L45 13 L39 13 C36 20, 28 20, 25 13 Z"
            fill={p}
            stroke={s}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <line x1="21" y1="32" x2="43" y2="32" stroke={s} strokeWidth="1.8" />
        </svg>
      );
    }
    if (gt === 'cardigan') {
      return (
        <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
          <path
            d="M18 10 L8 25 L14 34 L19 26 L19 48 L29 48 L29 14 L35 14 L35 48 L45 48 L45 26 L50 34 L56 25 L46 10 Z"
            fill={p}
            stroke={s}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <rect x="21" y="36" width="6" height="6" rx="1" fill={s} opacity="0.45" />
          <rect x="37" y="36" width="6" height="6" rx="1" fill={s} opacity="0.45" />
        </svg>
      );
    }
    if (gt === 'dress') {
      return (
        <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
          <path d="M23 7 L24 16 M41 7 L40 16" stroke={s} strokeWidth="2.4" strokeLinecap="round" />
          <path
            d="M21 15 C26 19, 38 19, 43 15 L41 27 L52 50 L12 50 L23 27 Z"
            fill={p}
            stroke={s}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <line x1="22.5" y1="27" x2="41.5" y2="27" stroke={s} strokeWidth="2.4" />
          <circle cx="32" cy="27" r="2.2" fill={s} />
        </svg>
      );
    }
    if (gt === 'blazer') {
      return (
        <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
          <path
            d="M19 10 L8 25 L14 35 L20 26 L19 48 L30 48 L30 17 L34 17 L34 48 L45 48 L44 26 L50 35 L56 25 L45 10 L38 10 L32 22 L26 10 Z"
            fill={p}
            stroke={s}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <circle cx="27" cy="33" r="1.6" fill="#d8bc7a" />
          <circle cx="37" cy="33" r="1.6" fill="#d8bc7a" />
          <circle cx="27" cy="39" r="1.6" fill="#d8bc7a" />
          <circle cx="37" cy="39" r="1.6" fill="#d8bc7a" />
        </svg>
      );
    }
    if (gt === 'tank') {
      return (
        <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
          <path
            d="M20 9 L26 9 C28 19, 36 19, 38 9 L44 9 L44 47 L20 47 Z"
            fill={p}
            stroke={s}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <line x1="20" y1="43" x2="44" y2="43" stroke={s} strokeWidth="1.8" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
        <path
          d="M19 10 L10 18 L15 26 L20 22 L20 48 L44 48 L44 22 L49 26 L54 18 L45 10 L38 10 L32 18 L26 10 Z"
          fill={p}
          stroke={s}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M26 10 L32 22 L38 10" fill="none" stroke={s} strokeWidth="2.2" strokeLinejoin="round" />
        {isRibbon && <circle cx="32" cy="21" r="2.6" fill={s} />}
      </svg>
    );
  }

  if (slot === 'bra') {
    return (
      <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
        {/* Straps */}
        <path d="M19 10 L21 24" stroke={a} strokeWidth={isSport ? 4 : 2.2} strokeLinecap="round" />
        <path d="M45 10 L43 24" stroke={a} strokeWidth={isSport ? 4 : 2.2} strokeLinecap="round" />
        {/* Band */}
        <rect x="10" y="34" width="44" height={isSport ? 8 : 5} rx="2" fill={s} />
        {/* Twin cups */}
        <path
          d={isSport
            ? 'M12 22 C16 20, 26 22, 32 26 C38 22, 48 20, 52 22 L54 36 L10 36 Z'
            : 'M11 26 C14 19, 27 19, 32 30 C37 19, 50 19, 53 26 L54 35 L10 35 Z'}
          fill={p}
          stroke={s}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {isLace && (
          <path
            d="M12 26 Q17 20 22 23 Q27 21 32 30 Q37 21 42 23 Q47 20 52 26"
            fill="none"
            stroke={s}
            strokeWidth="2"
            strokeDasharray="2 1.8"
          />
        )}
        {(isRibbon || isLace) && (
          <>
            <polygon points="32,31 28,28 28,34" fill={a} />
            <polygon points="32,31 36,28 36,34" fill={a} />
            <circle cx="32" cy="31" r="1.8" fill={s} />
          </>
        )}
      </svg>
    );
  }

  if (slot === 'skirt') {
    const gt = opt.garmentType ?? 'pleated';
    if (gt === 'shorts') {
      return (
        <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
          <rect x="15" y="13" width="34" height="6" rx="1.5" fill={s} />
          <path
            d="M15 19 L49 19 L52 40 L36 40 L32 29 L28 40 L12 40 Z"
            fill={p}
            stroke={s}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <line x1="12" y1="36" x2="28" y2="36" stroke={s} strokeWidth="1.8" />
          <line x1="36" y1="36" x2="52" y2="36" stroke={s} strokeWidth="1.8" />
          <circle cx="32" cy="16" r="1.6" fill="#f0e8d8" />
        </svg>
      );
    }
    if (gt === 'pants') {
      return (
        <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
          <rect x="17" y="7" width="30" height="6" rx="1.5" fill={s} />
          <path
            d="M17 13 L47 13 L45 50 L35 50 L32 25 L29 50 L19 50 Z"
            fill={p}
            stroke={s}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <line x1="19" y1="45" x2="29" y2="45" stroke={s} strokeWidth="1.8" />
          <line x1="35" y1="45" x2="45" y2="45" stroke={s} strokeWidth="1.8" />
          <circle cx="32" cy="10" r="1.6" fill="#f0e8d8" />
        </svg>
      );
    }
    if (gt === 'long_skirt') {
      return (
        <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
          <rect x="19" y="6" width="26" height="6" rx="1.5" fill={s} />
          <path
            d="M19 12 L8 50 L56 50 L45 12 Z"
            fill={p}
            stroke={s}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="25" y1="12" x2="18" y2="50" stroke={s} strokeWidth="1.5" opacity="0.6" />
          <line x1="32" y1="12" x2="32" y2="50" stroke={s} strokeWidth="1.5" opacity="0.6" />
          <line x1="39" y1="12" x2="46" y2="50" stroke={s} strokeWidth="1.5" opacity="0.6" />
        </svg>
      );
    }
    if (gt === 'wide_pants') {
      return (
        <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
          <rect x="17" y="7" width="30" height="6" rx="1.5" fill={s} />
          <path
            d="M17 13 L47 13 L52 50 L35 50 L32 25 L29 50 L12 50 Z"
            fill={p}
            stroke={s}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <rect x="29" y="8" width="6" height="4" rx="0.8" fill="#d6be8a" />
          <line x1="13" y1="45" x2="29" y2="45" stroke={s} strokeWidth="1.8" />
          <line x1="35" y1="45" x2="51" y2="45" stroke={s} strokeWidth="1.8" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
        <rect x="17" y="10" width="30" height="7" rx="1.5" fill={s} />
        <path
          d="M17 17 L9 46 L55 46 L47 17 Z"
          fill={p}
          stroke={s}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <line x1="23" y1="17" x2="18" y2="46" stroke={s} strokeWidth="2" />
        <line x1="32" y1="17" x2="32" y2="46" stroke={s} strokeWidth="2" />
        <line x1="41" y1="17" x2="46" y2="46" stroke={s} strokeWidth="2" />
      </svg>
    );
  }

  if (slot === 'briefs') {
    return (
      <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
        <path
          d="M10 17 L54 17 C54 27, 41 30, 35 45 L29 45 C23 30, 10 27, 10 17 Z"
          fill={p}
          stroke={s}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Waistband */}
        <path d="M10 17 L54 17 L54 22 L10 22 Z" fill={s} />
        {isStriped && (
          <>
            <line x1="12" y1="26" x2="52" y2="26" stroke={a} strokeWidth="2" />
            <line x1="18" y1="33" x2="46" y2="33" stroke={a} strokeWidth="2" />
          </>
        )}
        {isLace && (
          <path
            d="M10 22 Q18 29 29 45 M54 22 Q46 29 35 45"
            fill="none"
            stroke={s}
            strokeWidth="2"
            strokeDasharray="2 1.8"
          />
        )}
        {(isRibbon || isLace) && (
          <>
            <polygon points="32,21 28,18.5 28,23.5" fill={a} />
            <polygon points="32,21 36,18.5 36,23.5" fill={a} />
            <circle cx="32" cy="21" r="1.6" fill={p} />
          </>
        )}
      </svg>
    );
  }

  if (slot === 'stockings') {
    return (
      <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
        {[17, 35].map((x) => (
          <g key={x}>
            <path d={`M${x} 8 L${x + 11} 8 L${x + 10} 41 L${x + 15} 45 L${x + 15} 49 L${x + 1} 49 L${x + 1} 42 Z`} fill={p} stroke={s} strokeWidth="1.8" strokeLinejoin="round" />
            <rect x={x} y="8" width="11" height="5" fill={s} />
            {isStriped && <rect x={x} y="15" width="11" height="2.6" fill={s} />}
          </g>
        ))}
      </svg>
    );
  }

  if (slot === 'shoes') {
    return (
      <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
        <path
          d="M12 21 L26 21 L34 31 L52 34 C54 34, 55 37, 54 41 L11 41 Z"
          fill={p}
          stroke={s}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect x="10" y="38" width="45" height="6" rx="2" fill={s} />
        <line x1="29" y1="27" x2="36" y2="27" stroke={s} strokeWidth="2" strokeLinecap="round" />
        <line x1="33" y1="31" x2="40" y2="31" stroke={s} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  // accessory
  return (
    <svg viewBox="0 0 64 56" className="w-13 h-11" aria-hidden="true">
      {/* Choker band + gem */}
      <rect x="13" y="13" width="38" height="6" rx="2" fill={p} stroke={s} strokeWidth="1.6" />
      <polygon points="32,21 28,27 32,33 36,27" fill={a} stroke={s} strokeWidth="1.4" />
      {/* Bow */}
      <polygon points="32,42 17,34 19,50" fill={p} stroke={s} strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="32,42 47,34 45,50" fill={p} stroke={s} strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="32" cy="42" r="4" fill={s} />
    </svg>
  );
}

export default function WardrobeModal({
  open,
  character,
  onSelectCharacter,
  outfits,
  onChangeOutfit,
  onClose,
}: WardrobeModalProps) {
  const [activeTab, setActiveTab] = useState<WardrobeTab>('presets');
  const [peekUnderwear, setPeekUnderwear] = useState(true);
  const canvasHostRef = useRef<HTMLDivElement>(null);

  const charRef = useRef(character);
  const outfitRef = useRef(outfits[character]);
  const hideOuterRef = useRef({ bra: false, briefs: false });

  const hideOuterForBra = peekUnderwear && activeTab === 'bra';
  const hideOuterForBriefs = peekUnderwear && activeTab === 'briefs';

  useEffect(() => {
    charRef.current = character;
    outfitRef.current = outfits[character];
    hideOuterRef.current = { bra: hideOuterForBra, briefs: hideOuterForBriefs };
  }, [character, outfits, hideOuterForBra, hideOuterForBriefs]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const host = canvasHostRef.current;
    if (!host) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      32,
      Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight),
      0.08,
      30
    );
    camera.position.set(0, 0.90, 3.35);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.84, 0);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.25;
    controls.maxDistance = 4.6;
    controls.maxPolarAngle = Math.PI * 0.50;
    controls.minPolarAngle = 0.20;
    controls.update();

    // Soft studio lighting for full-body wardrobe inspection
    scene.add(new THREE.HemisphereLight(0xeef0ff, 0x2d2940, 0.65));
    const key = new THREE.DirectionalLight(0xfff5f0, 1.35);
    key.position.set(2.4, 4.4, 3.5);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xb5c2ea, 0.45);
    fill.position.set(-3.0, 2.0, 2.0);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xd2d8ff, 0.65);
    rim.position.set(-1.8, 3.2, -3.5);
    scene.add(rim);

    // Subtle round dressing podium
    const podium = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.60, 0.06, 40),
      new THREE.MeshStandardMaterial({ color: 0x35394d, roughness: 0.82 })
    );
    podium.position.y = -0.03;
    scene.add(podium);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.50, 0.54, 40),
      new THREE.MeshBasicMaterial({ color: 0x9bb6ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.002;
    scene.add(ring);

    const buildFaces = (canvases: ReturnType<typeof generateSoraFaceCanvases>) => {
      const t = new THREE.CanvasTexture(canvases.idle);
      t.magFilter = THREE.NearestFilter;
      t.minFilter = THREE.NearestFilter;
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const yukiFace = buildFaces(generateAllTextureCanvases().faces);
    const saraFace = buildFaces(generateSoraFaceCanvases());
    const hanaFace = buildFaces(generateHanaFaceCanvases());
    const lunaFace = buildFaces(generateLunaFaceCanvases());

    const buildRigForChar = (id: WardrobeCharacterId) =>
      id === 'sara'
        ? buildSculptedSoraRig(saraFace, false)
        : id === 'hana'
          ? buildSculptedHanaRig(hanaFace, false)
          : id === 'luna'
            ? buildSculptedLunaRig(lunaFace, false)
            : buildSculptedYukiRig(yukiFace, false);

    let builtChar: WardrobeCharacterId = charRef.current;
    let rig: YukiRig = buildRigForChar(builtChar);
    rig.seatBlock.visible = false;
    scene.add(rig.root);

    applyWardrobeToRig(rig, builtChar, outfitRef.current, {
      hideOuterForBra: hideOuterRef.current.bra,
      hideOuterForBriefs: hideOuterRef.current.briefs,
    });

    const onResize = () => {
      if (!host) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let disposed = false;
    let t = 0;
    let last = performance.now();

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;

      if (charRef.current !== builtChar) {
        scene.remove(rig.root);
        rig.dispose();
        builtChar = charRef.current;
        rig = buildRigForChar(builtChar);
        rig.seatBlock.visible = false;
        scene.add(rig.root);
      }

      applyWardrobeToRig(rig, builtChar, outfitRef.current, {
        hideOuterForBra: hideOuterRef.current.bra,
        hideOuterForBriefs: hideOuterRef.current.briefs,
      });

      // Gentle breathing in neutral standing wardrobe showcase pose
      rig.spine.rotation.x = Math.sin(t * 1.9) * 0.014;
      rig.leftUpperArm.rotation.z = 0.09 + Math.sin(t * 1.9) * 0.01;
      rig.rightUpperArm.rotation.z = -0.09 - Math.sin(t * 1.9) * 0.01;

      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        rafId = window.setTimeout(tick, 90);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(rafId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      rig.dispose();
      yukiFace.dispose();
      saraFace.dispose();
      hanaFace.dispose();
      lunaFace.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [open]);

  if (!open) return null;

  const currentOutfit = outfits[character];
  const catalog = getWardrobeCatalog(character);
  const presets = getWardrobePresets(character);
  const currentMeta = COMPANION_LIST.find((c) => c.id === character) ?? COMPANION_LIST[0];
  const charLabel = `${currentMeta.name} · ${currentMeta.heightLabel}`;

  const selectSlotOption = (slot: WardrobeSlot, optionId: string) => {
    onChangeOutfit(character, { ...currentOutfit, [slot]: optionId });
  };

  const resetOutfit = () => {
    onChangeOutfit(character, getDefaultOutfit(character));
  };

  const activePillColor = (id: WardrobeCharacterId) => {
    switch (id) {
      case 'sara':
        return 'bg-[#8ec5ff] text-[#0a1628]';
      case 'hana':
        return 'bg-[#f7b2be] text-[#2b0f18]';
      case 'luna':
        return 'bg-[#b9a0f0] text-[#140d26]';
      default:
        return 'bg-[#9bb6ff] text-[#0d1220]';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-xs p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Шкафчик — гардероб"
    >
      <div className="relative w-full max-w-[1080px] h-[min(760px,92vh)] rounded-2xl bg-[#141824] border border-white/14 shadow-2xl overflow-hidden flex flex-col">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 bg-[#10141f]">
          <div className="flex items-center gap-3 min-w-0 flex-wrap">
            <h2 className="text-sm sm:text-base font-semibold text-[#f3f6fb] whitespace-nowrap">
              Шкафчик · {charLabel}
            </h2>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#1b2131] border border-white/8">
              {COMPANION_LIST.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectCharacter(c.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                    character === c.id
                      ? activePillColor(c.id)
                      : 'text-[#9ea9c4] hover:text-white'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={resetOutfit}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1d2436] hover:bg-[#283148] border border-white/10 text-xs font-medium text-[#d8e0f2] cursor-pointer transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Сбросить</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть шкафчик"
              className="p-1.5 rounded-lg bg-[#1d2436] hover:bg-[#2c354f] text-[#cfd7e8] hover:text-white cursor-pointer transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main 2-column Wardrobe Layout: Left = Full-body 3D preview | Right = Top tabs + Bottom visual options */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          {/* LEFT: Full-body live 3D character preview */}
          <div className="relative w-full md:w-[42%] h-[300px] md:h-full bg-gradient-to-b from-[#272c40] via-[#1d2233] to-[#141724] border-b md:border-b-0 md:border-r border-white/10 shrink-0">
            <div ref={canvasHostRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
            {(activeTab === 'bra' || activeTab === 'briefs') && (
              <button
                type="button"
                onClick={() => setPeekUnderwear((v) => !v)}
                className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#10141f]/88 hover:bg-[#192030] border border-white/12 text-[11px] font-medium text-[#e5ebf7] cursor-pointer transition"
              >
                {peekUnderwear ? <Eye className="w-3.5 h-3.5 text-[#9bb6ff]" /> : <EyeOff className="w-3.5 h-3.5 text-[#9aa5be]" />}
                {peekUnderwear
                  ? activeTab === 'bra'
                    ? 'Верх скрыт для примерки'
                    : 'Низ скрыт для примерки'
                  : 'Показать без верхней одежды'}
              </button>
            )}
            <div className="pointer-events-none absolute bottom-3 inset-x-3 text-center text-[11px] text-[#98a3bf]">
              Тяните, чтобы повернуть · Колёсико — приблизить
            </div>
          </div>

          {/* RIGHT: Top category tabs + Bottom visual options grid */}
          <div className="flex-1 min-h-0 flex flex-col bg-[#161a27]">
            {/* TOP-RIGHT: Category tabs */}
            <div className="px-3 sm:px-4 pt-3 pb-2.5 border-b border-white/10 bg-[#121622]">
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Категории одежды">
                {WARDROBE_TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                        active
                          ? 'bg-[#9bb6ff] text-[#0d1220] shadow-xs'
                          : 'bg-[#1c2233] text-[#c3cde3] hover:bg-[#272f46] hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* BOTTOM-RIGHT: Scrollable visual options with full previews */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4">
              {activeTab === 'presets' ? (
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {presets.map((preset) => {
                    const isExact = (Object.keys(preset.outfit) as WardrobeSlot[]).every(
                      (slot) => currentOutfit[slot] === preset.outfit[slot]
                    );
                    const topOpt = getOption(character, 'top', preset.outfit.top);
                    const braOpt = getOption(character, 'bra', preset.outfit.bra);
                    const skirtOpt = getOption(character, 'skirt', preset.outfit.skirt);
                    const briefOpt = getOption(character, 'briefs', preset.outfit.briefs);
                    const stkOpt = getOption(character, 'stockings', preset.outfit.stockings);
                    const shoeOpt = getOption(character, 'shoes', preset.outfit.shoes);

                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onChangeOutfit(character, { ...preset.outfit })}
                        className={`group relative flex flex-col items-center gap-2 p-3 rounded-xl border text-left transition cursor-pointer ${
                          isExact
                            ? 'bg-[#222b44] border-[#9bb6ff] shadow-md'
                            : 'bg-[#1b2030] border-white/8 hover:border-white/24 hover:bg-[#21273b]'
                        }`}
                      >
                        {isExact && (
                          <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#9bb6ff] text-[#0d1220] flex items-center justify-center">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        )}
                        <div className="flex items-center justify-center gap-1 w-full py-2 rounded-lg bg-[#131724]">
                          <OptionPreviewSvg slot={topOpt.hidden ? 'bra' : 'top'} opt={topOpt.hidden ? braOpt : topOpt} />
                          <OptionPreviewSvg slot={skirtOpt.hidden ? 'briefs' : 'skirt'} opt={skirtOpt.hidden ? briefOpt : skirtOpt} />
                        </div>
                        <div className="w-full flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[#eef2fa] truncate">{preset.label}</span>
                          <div className="flex items-center -space-x-1 shrink-0">
                            {[topOpt, skirtOpt, stkOpt, shoeOpt].map((o, idx) => (
                              <span
                                key={idx}
                                className="w-3 h-3 rounded-full border border-[#11151e]"
                                style={{ backgroundColor: o.primary }}
                              />
                            ))}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {catalog[activeTab].map((opt) => {
                    const selected = currentOutfit[activeTab] === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => selectSlotOption(activeTab, opt.id)}
                        className={`relative flex flex-col items-center gap-2 p-3 rounded-xl border transition cursor-pointer ${
                          selected
                            ? 'bg-[#222b44] border-[#9bb6ff] shadow-md'
                            : 'bg-[#1b2030] border-white/8 hover:border-white/24 hover:bg-[#21273b]'
                        }`}
                      >
                        {selected && (
                          <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#9bb6ff] text-[#0d1220] flex items-center justify-center">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        )}
                        <div className="w-full h-[68px] rounded-lg bg-[#131724] flex items-center justify-center">
                          <OptionPreviewSvg slot={activeTab} opt={opt} />
                        </div>
                        <div className="w-full flex items-center justify-between gap-1.5">
                          <span className="text-xs font-medium text-[#eef2fa] truncate">{opt.label}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className="w-3 h-3 rounded-full border border-white/20"
                              style={{ backgroundColor: opt.primary }}
                            />
                            {!opt.hidden && (
                              <span
                                className="w-3 h-3 rounded-full border border-white/20"
                                style={{ backgroundColor: opt.secondary }}
                              />
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
