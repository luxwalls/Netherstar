import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Layers,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import * as THREE from 'three';
import {
  IdleAnimation,
  RunningAnimation,
  SkinViewer,
  WalkingAnimation,
} from 'skinview3d';
import type { CosmeticItem } from '../types/launcher';

interface WardrobeViewProps {
  skins: CosmeticItem[];
  capes: CosmeticItem[];
  equippedSkinId: string;
  equippedCapeId: string | null;
  onEquip: (skin: CosmeticItem, cape: CosmeticItem | null) => void;
  onAddCustomCosmetic: (type: 'skin' | 'cape', item: CosmeticItem) => void;
}

type PoseMode = 'idle' | 'walk' | 'run';

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return true;
  }
}

function attachThreePointStudioLights(viewer: SkinViewer): () => void {
  viewer.globalLight.intensity = 1.65;
  viewer.cameraLight.intensity = 1.15;

  const keyLight = new THREE.DirectionalLight(0xfff6ea, 1.85);
  keyLight.position.set(22, 32, 26);

  const rimLight = new THREE.DirectionalLight(0xa5b4fc, 1.45);
  rimLight.position.set(-24, 18, -26);

  const underFill = new THREE.DirectionalLight(0x94a3b8, 0.45);
  underFill.position.set(0, -18, 16);

  viewer.scene.add(keyLight, rimLight, underFill);
  return () => {
    viewer.scene.remove(keyLight, rimLight, underFill);
  };
}

function attachObsidianPedestal(viewer: SkinViewer): () => void {
  const pedestalGroup = new THREE.Group();
  pedestalGroup.name = 'netherstar-pedestal';

  // Main obsidian plinth sitting directly under the boots (feet sit at y = -16.25)
  const plinthGeo = new THREE.CylinderGeometry(10.5, 11.8, 1.4, 32);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a23,
    roughness: 0.45,
    metalness: 0.35,
  });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.y = -17.0;

  // Radiant silver enchantment ring embedded around the top bevel
  const ringGeo = new THREE.TorusGeometry(10.3, 0.22, 12, 48);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0x94a3b8,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.8,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -16.32;

  // Inner contact disc to ground the player visually
  const innerDiscGeo = new THREE.CylinderGeometry(7.2, 7.2, 0.16, 32);
  const innerDiscMat = new THREE.MeshStandardMaterial({
    color: 0x101017,
    roughness: 0.8,
    metalness: 0.15,
  });
  const innerDisc = new THREE.Mesh(innerDiscGeo, innerDiscMat);
  innerDisc.position.y = -16.25;

  // Subtle architectural grid under the plinth
  const grid = new THREE.GridHelper(44, 12, 0x3b3b4b, 0x1d1d26);
  grid.position.y = -17.75;

  pedestalGroup.add(plinth, ring, innerDisc, grid);
  viewer.scene.add(pedestalGroup);

  return () => {
    viewer.scene.remove(pedestalGroup);
    plinthGeo.dispose();
    plinthMat.dispose();
    ringGeo.dispose();
    ringMat.dispose();
    innerDiscGeo.dispose();
    innerDiscMat.dispose();
    grid.geometry.dispose();
    if (Array.isArray(grid.material)) {
      grid.material.forEach((m) => m.dispose());
    } else {
      grid.material.dispose();
    }
  };
}

function setHeroCameraAngle(viewer: SkinViewer) {
  viewer.camera.position.set(16, 6, 42);
  viewer.controls.target.set(0, 0, 0);
  viewer.adjustCameraDistance();
  viewer.controls.update();
}

// ---------------------------------------------------------------------------
// Single Shared Offscreen 3D Thumbnail Renderer Queue
// Prevents WebGL context exhaustion while rendering true 3D previews for all
// 20 Skins + 20 Capes.
// ---------------------------------------------------------------------------
interface RenderJob {
  cacheKey: string;
  mode: 'skin' | 'cape';
  url: string;
  fallbackSkinUrl: string;
  resolve: (dataUrl: string) => void;
}

const thumbnailCache = new Map<string, string>();
const renderQueue: RenderJob[] = [];
let queueActive = false;

async function processRenderQueue() {
  if (queueActive || renderQueue.length === 0) return;
  queueActive = true;

  let offscreenViewer: SkinViewer | null = null;
  let cleanupLights: (() => void) | null = null;
  let cleanupPedestal: (() => void) | null = null;

  try {
    const offscreenCanvas = document.createElement('canvas');
    offscreenViewer = new SkinViewer({
      canvas: offscreenCanvas,
      width: 156,
      height: 184,
      pixelRatio: 1,
      preserveDrawingBuffer: true,
      renderPaused: true,
      enableControls: false,
      background: '#13131B',
    });

    offscreenViewer.fov = 38;
    offscreenViewer.zoom = 0.9;
    cleanupLights = attachThreePointStudioLights(offscreenViewer);
    cleanupPedestal = attachObsidianPedestal(offscreenViewer);

    while (renderQueue.length > 0) {
      const job = renderQueue.shift()!;
      const cached = thumbnailCache.get(job.cacheKey);
      if (cached) {
        job.resolve(cached);
        continue;
      }

      try {
        if (job.mode === 'skin') {
          await offscreenViewer.loadSkin(job.url);
          offscreenViewer.resetCape();
          offscreenViewer.playerObject.skin.setOuterLayerVisible(true);
          offscreenViewer.playerObject.resetJoints();
          // Dynamic 3/4 hero stance so depth, pauldrons, and arms read clearly in 3D
          offscreenViewer.playerObject.skin.rightArm.rotation.x = 0.22;
          offscreenViewer.playerObject.skin.leftArm.rotation.x = -0.22;
          offscreenViewer.playerObject.skin.rightLeg.rotation.x = -0.18;
          offscreenViewer.playerObject.skin.leftLeg.rotation.x = 0.18;
          offscreenViewer.playerWrapper.rotation.y = -0.52;
          offscreenViewer.camera.position.set(14, 7, 46);
        } else {
          await offscreenViewer.loadSkin(job.fallbackSkinUrl);
          await offscreenViewer.loadCape(job.url, { backEquipment: 'cape' });
          offscreenViewer.playerObject.skin.setOuterLayerVisible(true);
          offscreenViewer.playerObject.resetJoints();
          offscreenViewer.playerObject.cape.rotation.x = 0.24;
          offscreenViewer.playerWrapper.rotation.y = 2.62;
          offscreenViewer.camera.position.set(-12, 8, 46);
        }

        offscreenViewer.camera.lookAt(0, -1, 0);
        offscreenViewer.adjustCameraDistance();
        offscreenViewer.render();

        const dataUrl = offscreenCanvas.toDataURL('image/png');
        thumbnailCache.set(job.cacheKey, dataUrl);
        job.resolve(dataUrl);
      } catch {
        job.resolve('');
      }

      // Yield briefly to keep UI interactive during batch 3D snapshot generation
      await new Promise((r) => setTimeout(r, 8));
    }
  } finally {
    cleanupPedestal?.();
    cleanupLights?.();
    offscreenViewer?.dispose();
    queueActive = false;
  }
}

function enqueueModelThumbnail(
  mode: 'skin' | 'cape',
  url: string,
  fallbackSkinUrl: string
): Promise<string> {
  const cacheKey = `${mode}:${url}`;
  const hit = thumbnailCache.get(cacheKey);
  if (hit) return Promise.resolve(hit);

  return new Promise((resolve) => {
    renderQueue.push({ cacheKey, mode, url, fallbackSkinUrl, resolve });
    void processRenderQueue();
  });
}

const ModelThumbnail3D: React.FC<{
  url: string;
  mode: 'skin' | 'cape';
  fallbackSkinUrl: string;
  alt: string;
}> = ({ url, mode, fallbackSkinUrl, alt }) => {
  const cacheKey = `${mode}:${url}`;
  const [renderedSrc, setRenderedSrc] = useState<string>(() => thumbnailCache.get(cacheKey) || '');

  useEffect(() => {
    let active = true;
    const hit = thumbnailCache.get(cacheKey);
    if (hit) {
      setRenderedSrc(hit);
      return;
    }

    enqueueModelThumbnail(mode, url, fallbackSkinUrl).then((dataUrl) => {
      if (active && dataUrl) {
        setRenderedSrc(dataUrl);
      }
    });

    return () => {
      active = false;
    };
  }, [cacheKey, mode, url, fallbackSkinUrl]);

  return (
    <div className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-lg bg-[#13131B]">
      {renderedSrc ? (
        <img
          src={renderedSrc}
          alt={alt}
          className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105"
        />
      ) : (
        <div className="flex flex-col items-center gap-1.5 text-slate-500">
          <div className="h-12 w-8 animate-pulse rounded bg-[#1E1E28]" />
          <span className="font-mono text-[11px]">Rendering 3D...</span>
        </div>
      )}
    </div>
  );
};

export const WardrobeView: React.FC<WardrobeViewProps> = ({
  skins,
  capes,
  equippedSkinId,
  equippedCapeId,
  onEquip,
  onAddCustomCosmetic,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewerRef = useRef<SkinViewer | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const [catalogTab, setCatalogTab] = useState<'skin' | 'cape'>('skin');
  const [selectedSkinId, setSelectedSkinId] = useState(equippedSkinId);
  const [selectedCapeId, setSelectedCapeId] = useState<string | null>(equippedCapeId);
  const [poseMode, setPoseMode] = useState<PoseMode>('walk');
  const [showCape, setShowCape] = useState(true);
  const [showArmorLayer, setShowArmorLayer] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [equipSaved, setEquipSaved] = useState(false);

  const selectedSkin = skins.find((s) => s.id === selectedSkinId) || skins[0];
  const selectedCape = capes.find((c) => c.id === selectedCapeId) || null;
  const mannequinSkinUrl = selectedSkin?.url || skins[0]?.url || '/cosmetics/skins/nether-star.png';

  // Initialize 3D SkinViewer studio once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const viewer = new SkinViewer({
      canvas,
      width: 380,
      height: 450,
      pixelRatio: isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
      preserveDrawingBuffer: true,
      background: '#13131B',
    });

    viewer.fov = 40;
    viewer.zoom = 0.86;
    setHeroCameraAngle(viewer);
    viewer.autoRotate = !prefersReducedMotion;
    viewer.autoRotateSpeed = 0.45;
    viewer.animation = prefersReducedMotion ? new IdleAnimation() : new WalkingAnimation();

    const cleanupLights = attachThreePointStudioLights(viewer);
    const cleanupPedestal = attachObsidianPedestal(viewer);
    viewerRef.current = viewer;

    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => setContextLost(false);

    canvas.addEventListener('webglcontextlost', handleLost);
    canvas.addEventListener('webglcontextrestored', handleRestored);

    return () => {
      canvas.removeEventListener('webglcontextlost', handleLost);
      canvas.removeEventListener('webglcontextrestored', handleRestored);
      cleanupPedestal();
      cleanupLights();
      viewer.dispose();
      viewerRef.current = null;
    };
  }, []);

  // Update textures cleanly when selection changes
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || !selectedSkin) return;
    viewer.loadSkin(selectedSkin.url).catch(() => {});
  }, [selectedSkin]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    if (showCape && selectedCape) {
      viewer.loadCape(selectedCape.url, { backEquipment: 'cape' }).catch(() => {});
    } else {
      viewer.resetCape();
    }
  }, [selectedCape, showCape]);

  // Toggle 3D armor outer relief layer
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.playerObject.skin.setOuterLayerVisible(showArmorLayer);
  }, [showArmorLayer]);

  // Sync pose & auto-rotate
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    if (poseMode === 'idle') viewer.animation = new IdleAnimation();
    else if (poseMode === 'walk') viewer.animation = new WalkingAnimation();
    else viewer.animation = new RunningAnimation();
  }, [poseMode]);

  useEffect(() => {
    if (viewerRef.current) {
      viewerRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Gently rotate model to show cape when user clicks Capes tab
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    if (catalogTab === 'cape') {
      viewer.playerWrapper.rotation.y = 2.65;
    } else {
      viewer.playerWrapper.rotation.y = 0.35;
    }
  }, [catalogTab]);

  const handleUploadPng = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const customItem: CosmeticItem = {
        id: `custom-${catalogTab}-${Date.now()}`,
        name: file.name.replace(/\.png$/i, ''),
        description: `Custom uploaded ${catalogTab} texture`,
        accent: '#F8FAFC',
        primary: '#18181B',
        url: dataUrl,
        isCustom: true,
      };
      onAddCustomCosmetic(catalogTab, customItem);
      if (catalogTab === 'skin') setSelectedSkinId(customItem.id);
      else setSelectedCapeId(customItem.id);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleEquipClick = () => {
    if (!selectedSkin) return;
    onEquip(selectedSkin, showCape ? selectedCape : null);
    setEquipSaved(true);
    window.setTimeout(() => setEquipSaved(false), 1800);
  };

  const isAlreadyEquipped =
    selectedSkin?.id === equippedSkinId &&
    (showCape ? selectedCape?.id ?? null : null) === equippedCapeId;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: 3D SkinViewer Stage */}
      <section className="flex flex-col justify-between rounded-xl border border-[#1E1E24] bg-[#121216] p-5 lg:col-span-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-xl font-bold text-[#F8FAFC]">
              3D Cosmetics Studio
            </h1>
            <p className="text-xs text-slate-400">
              Drag to orbit · Scroll to zoom · Live 3D Mesh
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (viewerRef.current) setHeroCameraAngle(viewerRef.current);
            }}
            aria-label="Reset 3D camera pose"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#1E1E24] bg-[#09090B] px-2.5 py-1.5 text-xs text-slate-300 hover:text-white whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <div className="relative my-4 flex flex-1 items-center justify-center overflow-hidden rounded-xl bg-[#13131B]">
          {contextLost ? (
            <div className="flex h-[450px] flex-col items-center justify-center p-6 text-center">
              <p className="text-sm font-medium text-slate-200">3D viewport paused</p>
              <p className="mt-1 text-xs text-slate-400">WebGL context lost; waiting to restore.</p>
            </div>
          ) : (
            <canvas
              ref={canvasRef}
              data-testid="skinview-canvas"
              className="block max-w-full cursor-grab active:cursor-grabbing"
            />
          )}
        </div>

        {/* Pose & Equip Controls */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-[#09090B] p-1">
              {(['idle', 'walk', 'run'] as PoseMode[]).map((pose) => (
                <button
                  key={pose}
                  type="button"
                  onClick={() => setPoseMode(pose)}
                  className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                    poseMode === pose
                      ? 'bg-[#1E1E24] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {pose}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowArmorLayer((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  showArmorLayer
                    ? 'border-white/25 bg-white/10 text-white'
                    : 'border-[#1E1E24] bg-[#09090B] text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>3D Layer</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCape((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E1E24] bg-[#09090B] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap shrink-0"
              >
                {showCape ? (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{showCape ? 'Cape On' : 'Cape Off'}</span>
              </button>

              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  autoRotate
                    ? 'border-white/25 bg-white/10 text-white'
                    : 'border-[#1E1E24] bg-[#09090B] text-slate-400 hover:text-white'
                }`}
              >
                Spin
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[#1E1E24] pt-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {selectedSkin?.name || 'Nether Star'}
              </p>
              <p className="truncate text-xs text-slate-400">
                {showCape && selectedCape ? selectedCape.name : 'No cape equipped'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleEquipClick}
              data-testid="equip-cosmetic-btn"
              className="nether-cta-glint inline-flex items-center gap-1.5 rounded-lg bg-[#F8FAFC] px-5 py-2.5 text-xs font-bold text-[#09090B] hover:bg-white whitespace-nowrap shrink-0"
            >
              {equipSaved || isAlreadyEquipped ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Equipped</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Equip</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Right: 20 Skins & 20 Capes 3D Model Gallery */}
      <section className="flex flex-col rounded-xl border border-[#1E1E24] bg-[#121216] p-5 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E1E24] pb-4">
          <div className="flex items-center gap-1 rounded-lg bg-[#09090B] p-1">
            <button
              type="button"
              onClick={() => setCatalogTab('skin')}
              className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                catalogTab === 'skin'
                  ? 'bg-[#1E1E24] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Skins ({skins.length})
            </button>
            <button
              type="button"
              onClick={() => setCatalogTab('cape')}
              className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                catalogTab === 'cape'
                  ? 'bg-[#1E1E24] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Capes ({capes.length})
            </button>
          </div>

          <div>
            <input
              ref={uploadInputRef}
              type="file"
              accept="image/png"
              onChange={handleUploadPng}
              className="hidden"
              aria-label="Upload custom skin or cape PNG"
            />
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E1E24] bg-[#09090B] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Upload {catalogTab === 'skin' ? 'Skin' : 'Cape'} PNG</span>
            </button>
          </div>
        </div>

        <div
          className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4"
          data-testid="cosmetics-grid"
        >
          {catalogTab === 'skin'
            ? skins.map((skin) => {
                const selected = selectedSkinId === skin.id;
                const equipped = equippedSkinId === skin.id;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    onClick={() => setSelectedSkinId(skin.id)}
                    className={`group flex flex-col gap-2 rounded-xl p-2.5 text-left transition-colors ${
                      selected
                        ? 'bg-[#1D1D26] ring-1 ring-white/40'
                        : 'bg-[#0B0B0E] hover:bg-[#16161C]'
                    }`}
                  >
                    <ModelThumbnail3D
                      url={skin.url}
                      mode="skin"
                      fallbackSkinUrl={mannequinSkinUrl}
                      alt={`${skin.name} 3D model`}
                    />
                    <div className="w-full px-0.5">
                      <p className="truncate text-xs font-semibold text-slate-100">{skin.name}</p>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">3D Skin</span>
                        {equipped && (
                          <span className="shrink-0 text-[11px] font-medium text-emerald-300">
                            Equipped
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            : capes.map((cape) => {
                const selected = selectedCapeId === cape.id;
                const equipped = equippedCapeId === cape.id;
                return (
                  <button
                    key={cape.id}
                    type="button"
                    onClick={() => {
                      setSelectedCapeId(cape.id);
                      setShowCape(true);
                    }}
                    className={`group flex flex-col gap-2 rounded-xl p-2.5 text-left transition-colors ${
                      selected
                        ? 'bg-[#1D1D26] ring-1 ring-white/40'
                        : 'bg-[#0B0B0E] hover:bg-[#16161C]'
                    }`}
                  >
                    <ModelThumbnail3D
                      url={cape.url}
                      mode="cape"
                      fallbackSkinUrl={mannequinSkinUrl}
                      alt={`${cape.name} 3D cape model`}
                    />
                    <div className="w-full px-0.5">
                      <p className="truncate text-xs font-semibold text-slate-100">{cape.name}</p>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">3D Cape</span>
                        {equipped && (
                          <span className="shrink-0 text-[11px] font-medium text-emerald-300">
                            Equipped
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
        </div>
      </section>
    </div>
  );
};
