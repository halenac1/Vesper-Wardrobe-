import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Download,
  Bookmark,
  Check,
  UserCheck,
  Loader2,
  RotateCcw,
  Layers,
  AlertCircle,
  X,
  Share2,
} from "lucide-react";
import { STUDIO_MODEL_IMAGE } from "../data/starterWardrobe";
import {
  WARDROBE_CATEGORIES,
  type FeedPost,
  type SavedOutfit,
  type TryOnAnalysis,
  type TryOnLayerTransform,
  type UserAccount,
  type WardrobeCategory,
  type WardrobeItem,
  type WeatherSnapshot,
} from "../types/wardrobe";
import {
  fileToOptimizedDataUrl,
  imageUrlToBase64,
  loadImage,
} from "../utils/imageCrop";

interface VirtualTryOnViewProps {
  items: WardrobeItem[];
  initialSelectedIds: string[];
  weather: WeatherSnapshot | null;
  currentUser?: UserAccount | null;
  onSaveOutfit: (look: SavedOutfit) => void;
  onPostToFeed: (post: Omit<FeedPost, "id" | "likes" | "createdAt">) => void;
}

function getDefaultTransform(item: WardrobeItem): TryOnLayerTransform {
  const sub = item.subcategory.toLowerCase();
  switch (item.category) {
    case "Outerwear":
      return {
        x: 0,
        y: 19,
        scale: 0.48,
        rotation: 0,
        opacity: 0.96,
        blendMultiply: true,
        zIndex: 30,
      };
    case "Tops":
      return {
        x: 0,
        y: 20,
        scale: 0.41,
        rotation: 0,
        opacity: 0.96,
        blendMultiply: true,
        zIndex: 22,
      };
    case "Dresses & Suits":
      return {
        x: 0,
        y: 22,
        scale: 0.5,
        rotation: 0,
        opacity: 0.96,
        blendMultiply: true,
        zIndex: 25,
      };
    case "Bottoms":
      return {
        x: 0,
        y: 43,
        scale: 0.44,
        rotation: 0,
        opacity: 0.96,
        blendMultiply: true,
        zIndex: 15,
      };
    case "Footwear":
      return {
        x: 0,
        y: 78,
        scale: 0.23,
        rotation: 0,
        opacity: 0.98,
        blendMultiply: true,
        zIndex: 18,
      };
    case "Bags":
      return {
        x: 24,
        y: 46,
        scale: 0.23,
        rotation: 0,
        opacity: 0.98,
        blendMultiply: true,
        zIndex: 35,
      };
    case "Accessories":
    default:
      if (sub.includes("sunglass") || sub.includes("eyewear") || sub.includes("hat")) {
        return {
          x: 0,
          y: 11,
          scale: 0.16,
          rotation: 0,
          opacity: 0.96,
          blendMultiply: true,
          zIndex: 42,
        };
      }
      return {
        x: -22,
        y: 46,
        scale: 0.14,
        rotation: 0,
        opacity: 0.98,
        blendMultiply: true,
        zIndex: 40,
      };
  }
}

export function VirtualTryOnView({
  items,
  initialSelectedIds,
  weather,
  currentUser,
  onSaveOutfit,
  onPostToFeed,
}: VirtualTryOnViewProps) {
  const userPhotoInputRef = useRef<HTMLInputElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);

  const [avatarMode, setAvatarMode] = useState<"studio" | "custom">("studio");
  const [customPhotoUrl, setCustomPhotoUrl] = useState<string>("");
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    initialSelectedIds.length > 0
      ? initialSelectedIds
      : items.slice(0, 3).map((i) => i.id)
  );
  const [transforms, setTransforms] = useState<Record<string, TryOnLayerTransform>>({});
  const [activeLayerId, setActiveLayerId] = useState<string | null>(null);
  const [rackCategory, setRackCategory] = useState<WardrobeCategory | "All">("All");

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<TryOnAnalysis | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);
  const [postedToast, setPostedToast] = useState(false);

  // Sync incoming selection when navigated from Wardrobe or Weather Looks
  useEffect(() => {
    if (initialSelectedIds.length > 0) {
      setSelectedIds(initialSelectedIds);
      setActiveLayerId(initialSelectedIds[0]);
      setAnalysis(null);
    }
  }, [initialSelectedIds]);

  const activeItems = useMemo(
    () => items.filter((it) => selectedIds.includes(it.id)),
    [items, selectedIds]
  );

  // Ensure every active item has a transform entry
  useEffect(() => {
    setTransforms((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const item of activeItems) {
        if (!next[item.id]) {
          next[item.id] = getDefaultTransform(item);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [activeItems]);

  const activeBackdropUrl =
    avatarMode === "custom" && customPhotoUrl ? customPhotoUrl : STUDIO_MODEL_IMAGE;

  function toggleItem(item: WardrobeItem) {
    setAnalysis(null);
    setSavedToast(false);
    setSelectedIds((prev) => {
      if (prev.includes(item.id)) {
        const next = prev.filter((id) => id !== item.id);
        if (activeLayerId === item.id) {
          setActiveLayerId(next[0] ?? null);
        }
        return next;
      }
      setActiveLayerId(item.id);
      return [...prev, item.id];
    });
  }

  function updateTransform(id: string, patch: Partial<TryOnLayerTransform>) {
    setTransforms((prev) => {
      const item = items.find((i) => i.id === id);
      const base = prev[id] || (item ? getDefaultTransform(item) : undefined);
      if (!base) return prev;
      return { ...prev, [id]: { ...base, ...patch } };
    });
  }

  function resetLayer(id: string) {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    setTransforms((prev) => ({
      ...prev,
      [id]: getDefaultTransform(item),
    }));
  }

  async function handleUploadUserPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl } = await fileToOptimizedDataUrl(file, 1280, 0.9);
      setCustomPhotoUrl(dataUrl);
      setAvatarMode("custom");
      setAnalysis(null);
    } catch {
      setErrorMsg("Unable to read your photo. Please try another JPEG or PNG image.");
    }
    e.target.value = "";
  }

  // Pointer drag support for positioning layers directly on the mirror
  const dragState = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  function handlePointerDown(e: React.PointerEvent, id: string) {
    e.stopPropagation();
    setActiveLayerId(id);
    const t = transforms[id];
    if (!t) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragState.current = {
      id,
      startX: e.clientX,
      startY: e.clientY,
      origX: t.x,
      origY: t.y,
    };
  }

  function handlePointerMove(e: React.PointerEvent) {
    const drag = dragState.current;
    const mirror = mirrorRef.current;
    if (!drag || !mirror) return;
    const rect = mirror.getBoundingClientRect();
    const dxPct = ((e.clientX - drag.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startY) / rect.height) * 100;
    updateTransform(drag.id, {
      x: Math.max(-45, Math.min(45, Math.round((drag.origX + dxPct) * 10) / 10)),
      y: Math.max(0, Math.min(92, Math.round((drag.origY + dyPct) * 10) / 10)),
    });
  }

  function handlePointerUp() {
    dragState.current = null;
  }

  async function renderCompositeSnapshot(): Promise<string> {
    const width = 720;
    const height = 960;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return activeBackdropUrl;

    ctx.fillStyle = "#FAF9F6";
    ctx.fillRect(0, 0, width, height);

    try {
      const bgImg = await loadImage(activeBackdropUrl);
      const scale = Math.min(width / bgImg.width, height / bgImg.height);
      const drawW = bgImg.width * scale;
      const drawH = bgImg.height * scale;
      ctx.drawImage(bgImg, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
    } catch {
      // keep studio backdrop
    }

    const sorted = [...activeItems].sort(
      (a, b) => (transforms[a.id]?.zIndex ?? 20) - (transforms[b.id]?.zIndex ?? 20)
    );

    for (const item of sorted) {
      const t = transforms[item.id] ?? getDefaultTransform(item);
      try {
        const layerImg = await loadImage(item.imageUrl);
        const targetW = width * t.scale;
        const targetH = (layerImg.height / layerImg.width) * targetW;
        const centerX = width / 2 + (t.x / 100) * width;
        const topY = (t.y / 100) * height;

        ctx.save();
        ctx.globalAlpha = t.opacity;
        ctx.globalCompositeOperation = t.blendMultiply ? "multiply" : "source-over";
        ctx.translate(centerX, topY + targetH / 2);
        ctx.rotate((t.rotation * Math.PI) / 180);
        ctx.drawImage(layerImg, -targetW / 2, -targetH / 2, targetW, targetH);
        ctx.restore();
      } catch {
        // skip unreadable layer
      }
    }

    return canvas.toDataURL("image/png");
  }

  async function handleDownloadSnapshot() {
    const dataUrl = await renderCompositeSnapshot();
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `vesper-look-${Date.now()}.png`;
    link.click();
  }

  async function handleSaveLook() {
    if (activeItems.length === 0) return;
    const snapshotDataUrl = await renderCompositeSnapshot();
    onSaveOutfit({
      id: `look-${Date.now()}`,
      title:
        activeItems.length === 1
          ? activeItems[0].name
          : `${activeItems[0].primaryColor} ${activeItems[0].subcategory} Look`,
      itemIds: activeItems.map((i) => i.id),
      occasion: "Try-On Look",
      weatherNote: weather
        ? `${weather.locationName} · ${weather.temperatureF}°F`
        : undefined,
      snapshotDataUrl,
      createdAt: new Date().toISOString(),
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2600);
  }

  async function handlePostToFeed() {
    if (activeItems.length === 0) return;
    const snapshotDataUrl = await renderCompositeSnapshot();
    const defaultTitle =
      activeItems.length === 1
        ? activeItems[0].name
        : `${activeItems[0].primaryColor} ${activeItems[0].subcategory} Look`;

    onPostToFeed({
      title: defaultTitle,
      caption:
        analysis?.overallImpression ||
        `Tried on ${activeItems.map((i) => i.name).join(", ")} in Vesper Studio.`,
      authorName: currentUser?.displayName || "You",
      authorHandle: currentUser ? `@${currentUser.username}` : "@mycloset",
      occasion: "Everyday",
      weatherNote: weather
        ? `${weather.temperatureF}°F · ${weather.conditionLabel}`
        : undefined,
      itemIds: activeItems.map((i) => i.id),
      coverImageUrl: snapshotDataUrl,
      likedByMe: false,
      savedByMe: true,
      isMine: true,
    });
    setPostedToast(true);
    setTimeout(() => setPostedToast(false), 2600);
  }

  async function handleAnalyzeStyling() {
    if (activeItems.length === 0) return;
    setIsAnalyzing(true);
    setErrorMsg(null);
    try {
      const { base64, mimeType } = await imageUrlToBase64(activeBackdropUrl);
      const res = await fetch("/api/tryon/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          avatarImageBase64: base64,
          avatarMimeType: mimeType,
          selectedItems: activeItems.map((i) => ({
            name: i.name,
            category: i.category,
            primaryColor: i.primaryColor,
            material: i.material,
            formality: i.formality,
            weatherTier: i.weatherTier,
          })),
          weatherSummary: weather
            ? `${weather.locationName}, ${weather.temperatureF}°F (${weather.conditionLabel})`
            : undefined,
        }),
      });
      const data = (await res.json()) as TryOnAnalysis & { error?: string };
      if (!res.ok) throw new Error(data.error || "Unable to analyze outfit.");
      setAnalysis(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to analyze fit.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  const rackItems = useMemo(
    () =>
      rackCategory === "All"
        ? items
        : items.filter((i) => i.category === rackCategory),
    [items, rackCategory]
  );

  const selectedLayerItem = activeItems.find((i) => i.id === activeLayerId);
  const selectedLayerTransform = selectedLayerItem
    ? transforms[selectedLayerItem.id] ?? getDefaultTransform(selectedLayerItem)
    : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 pb-24 md:pb-14 space-y-8">
      <header className="border-b border-[#E6E2DA] dark:border-[#2E2B27] pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
            Virtual Fitting Room
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#171614] dark:text-[#F4F1EA] tracking-tight text-balance">
            Try on pieces virtually, adjust proportions, and review fit harmony.
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-flex p-1 bg-[#F2EFE9] dark:bg-[#262421] rounded-xl">
            <button
              type="button"
              onClick={() => setAvatarMode("studio")}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                avatarMode === "studio"
                  ? "bg-white dark:bg-[#111110] text-[#171614] dark:text-[#F4F1EA] shadow-xs"
                  : "text-[#635E56] dark:text-[#A39D93]"
              }`}
            >
              Studio Model
            </button>
            <button
              type="button"
              onClick={() =>
                customPhotoUrl
                  ? setAvatarMode("custom")
                  : userPhotoInputRef.current?.click()
              }
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                avatarMode === "custom"
                  ? "bg-white dark:bg-[#111110] text-[#171614] dark:text-[#F4F1EA] shadow-xs"
                  : "text-[#635E56] dark:text-[#A39D93]"
              }`}
            >
              {customPhotoUrl ? "My Photo" : "Upload My Photo"}
            </button>
          </div>

          <button
            type="button"
            onClick={() => userPhotoInputRef.current?.click()}
            className="min-h-[42px] px-3.5 py-2 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] hover:border-[#171614] dark:hover:border-[#F4F1EA] text-[#171614] dark:text-[#F4F1EA] text-xs font-medium rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            Change Photo
          </button>

          <input
            ref={userPhotoInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadUserPhoto}
            className="hidden"
          />
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Interactive Mirror Canvas (always light studio backdrop for multiply blend) */}
        <section className="lg:col-span-6 space-y-4">
          <div
            ref={mirrorRef}
            onClick={() => setActiveLayerId(null)}
            className="relative aspect-[3/4] w-full max-w-lg mx-auto rounded-3xl overflow-hidden bg-[#FAF9F6] border border-[#E6E2DA] dark:border-[#2E2B27] select-none touch-none"
          >
            <img
              src={activeBackdropUrl}
              alt="Virtual try-on portrait"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain pointer-events-none"
            />

            {activeItems
              .slice()
              .sort(
                (a, b) =>
                  (transforms[a.id]?.zIndex ?? 20) - (transforms[b.id]?.zIndex ?? 20)
              )
              .map((item) => {
                const t = transforms[item.id] ?? getDefaultTransform(item);
                const isSelected = activeLayerId === item.id;
                return (
                  <div
                    key={item.id}
                    onPointerDown={(e) => handlePointerDown(e, item.id)}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveLayerId(item.id);
                    }}
                    style={{
                      left: `calc(50% + ${t.x}%)`,
                      top: `${t.y}%`,
                      width: `${t.scale * 100}%`,
                      opacity: t.opacity,
                      zIndex: t.zIndex,
                      transform: `translate(-50%, 0) rotate(${t.rotation}deg)`,
                      mixBlendMode: t.blendMultiply ? "multiply" : "normal",
                    }}
                    className={`absolute cursor-grab active:cursor-grabbing rounded-xl transition-shadow ${
                      isSelected ? "ring-2 ring-[#1D4ED8] ring-offset-2" : ""
                    }`}
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-full h-auto pointer-events-none rounded-lg"
                    />
                  </div>
                );
              })}

            {activeItems.length === 0 && (
              <div className="absolute inset-x-6 bottom-6 bg-white/90 backdrop-blur-md border border-[#E6E2DA] rounded-2xl p-4 text-center text-sm text-[#635E56]">
                Select clothes or accessories from the rack to layer them onto the mirror.
              </div>
            )}
          </div>

          {/* Mirror Action Bar */}
          <div className="max-w-lg mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveLook}
                disabled={activeItems.length === 0}
                className="min-h-[44px] px-3.5 py-2 bg-[#171614] dark:bg-[#F4F1EA] hover:opacity-90 text-[#FAF9F6] dark:text-[#111110] text-sm font-medium rounded-xl inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {savedToast ? (
                  <>
                    <Check className="w-4 h-4" />
                    Saved
                  </>
                ) : (
                  <>
                    <Bookmark className="w-4 h-4" />
                    Save Look
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handlePostToFeed}
                disabled={activeItems.length === 0}
                className="min-h-[44px] px-3.5 py-2 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] hover:border-[#171614] dark:hover:border-[#F4F1EA] text-[#171614] dark:text-[#F4F1EA] text-sm font-medium rounded-xl inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {postedToast ? (
                  <>
                    <Check className="w-4 h-4" />
                    Posted
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" />
                    Post to Feed
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadSnapshot}
                disabled={activeItems.length === 0}
                aria-label="Export PNG snapshot"
                className="min-h-[44px] px-3 py-2 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] hover:border-[#171614] dark:hover:border-[#F4F1EA] text-[#171614] dark:text-[#F4F1EA] text-sm font-medium rounded-xl inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAnalyzeStyling}
              disabled={isAnalyzing || activeItems.length === 0}
              className="min-h-[44px] px-4 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-sm font-medium rounded-xl inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <UserCheck className="w-4 h-4" />
                  AI Fit Check
                </>
              )}
            </button>
          </div>

          {/* Selected Layer Fine-Tuning Controls */}
          {selectedLayerItem && selectedLayerTransform && (
            <div className="max-w-lg mx-auto bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-[#635E56] dark:text-[#A39D93]">
                    Active Layer · Drag on mirror to move
                  </p>
                  <p className="text-sm font-semibold text-[#171614] dark:text-[#F4F1EA]">
                    {selectedLayerItem.name}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => resetLayer(selectedLayerItem.id)}
                    aria-label="Reset layer position"
                    className="min-h-[36px] px-2.5 py-1 bg-[#F2EFE9] dark:bg-[#262421] hover:bg-[#E6E2DA] dark:hover:bg-[#322F2B] rounded-lg text-xs font-medium text-[#171614] dark:text-[#F4F1EA] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleItem(selectedLayerItem)}
                    aria-label="Remove layer"
                    className="min-h-[36px] px-2.5 py-1 bg-[#F2EFE9] dark:bg-[#262421] hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-700 dark:hover:text-red-300 rounded-lg text-xs font-medium text-[#635E56] dark:text-[#A39D93] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Remove
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="flex justify-between text-[#635E56] dark:text-[#A39D93]">
                    <span>Scale</span>
                    <span className="font-mono tabular-nums">
                      {Math.round(selectedLayerTransform.scale * 100)}%
                    </span>
                  </span>
                  <input
                    type="range"
                    min={0.12}
                    max={0.85}
                    step={0.01}
                    value={selectedLayerTransform.scale}
                    onChange={(e) =>
                      updateTransform(selectedLayerItem.id, {
                        scale: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#171614] dark:accent-[#F4F1EA]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="flex justify-between text-[#635E56] dark:text-[#A39D93]">
                    <span>Tilt</span>
                    <span className="font-mono tabular-nums">
                      {selectedLayerTransform.rotation}°
                    </span>
                  </span>
                  <input
                    type="range"
                    min={-25}
                    max={25}
                    step={1}
                    value={selectedLayerTransform.rotation}
                    onChange={(e) =>
                      updateTransform(selectedLayerItem.id, {
                        rotation: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#171614] dark:accent-[#F4F1EA]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="flex justify-between text-[#635E56] dark:text-[#A39D93]">
                    <span>Opacity</span>
                    <span className="font-mono tabular-nums">
                      {Math.round(selectedLayerTransform.opacity * 100)}%
                    </span>
                  </span>
                  <input
                    type="range"
                    min={0.45}
                    max={1}
                    step={0.02}
                    value={selectedLayerTransform.opacity}
                    onChange={(e) =>
                      updateTransform(selectedLayerItem.id, {
                        opacity: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#171614] dark:accent-[#F4F1EA]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#F2EFE9] dark:border-[#2E2B27]">
                <button
                  type="button"
                  onClick={() =>
                    updateTransform(selectedLayerItem.id, {
                      blendMultiply: !selectedLayerTransform.blendMultiply,
                    })
                  }
                  className="min-h-[36px] px-3 py-1 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-lg text-xs font-medium text-[#171614] dark:text-[#F4F1EA] cursor-pointer"
                >
                  Backdrop Blend: {selectedLayerTransform.blendMultiply ? "Studio Seamless" : "Crisp Cutout"}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateTransform(selectedLayerItem.id, {
                      zIndex: selectedLayerTransform.zIndex + 5,
                    })
                  }
                  className="min-h-[36px] px-3 py-1 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-lg text-xs font-medium text-[#171614] dark:text-[#F4F1EA] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Bring Forward
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Right: Wardrobe Rack & AI Fit Analysis */}
        <section className="lg:col-span-6 space-y-6">
          {errorMsg && (
            <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-2xl p-4 flex items-start gap-3 text-sm text-red-900 dark:text-red-200">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <p>{errorMsg}</p>
            </div>
          )}

          {analysis && (
            <div className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-2xl text-[#171614] dark:text-[#F4F1EA]">
                  Vesper Fit & Styling Review
                </h2>
                <button
                  type="button"
                  onClick={() => setAnalysis(null)}
                  className="text-xs text-[#635E56] dark:text-[#A39D93] hover:text-[#171614] dark:hover:text-[#F4F1EA] cursor-pointer"
                >
                  Dismiss
                </button>
              </div>

              <div className="space-y-3 text-sm divide-y divide-[#F2EFE9] dark:divide-[#2E2B27]">
                <div className="pt-1">
                  <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
                    Overall Silhouette
                  </p>
                  <p className="text-[#171614] dark:text-[#F4F1EA] mt-0.5">
                    {analysis.overallImpression}
                  </p>
                </div>
                <div className="pt-3">
                  <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
                    Color & Texture Harmony
                  </p>
                  <p className="text-[#171614] dark:text-[#F4F1EA] mt-0.5">
                    {analysis.colorHarmony}
                  </p>
                </div>
                <div className="pt-3">
                  <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
                    Proportion Notes
                  </p>
                  <p className="text-[#171614] dark:text-[#F4F1EA] mt-0.5">
                    {analysis.proportionNotes}
                  </p>
                </div>
                <div className="pt-3">
                  <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
                    Weather & Accessory Finish
                  </p>
                  <p className="text-[#171614] dark:text-[#F4F1EA] mt-0.5">
                    {analysis.weatherReadiness} {analysis.accessorySuggestion}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Rack Selection */}
          <div className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-editorial text-xl text-[#171614] dark:text-[#F4F1EA]">
                  Wardrobe Rack
                </h2>
                <p className="text-xs text-[#635E56] dark:text-[#A39D93]">
                  Tap pieces to add or remove from your look ({activeItems.length} active)
                </p>
              </div>

              {activeItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedIds([]);
                    setActiveLayerId(null);
                    setAnalysis(null);
                  }}
                  className="text-xs font-medium text-[#635E56] dark:text-[#A39D93] hover:text-[#171614] dark:hover:text-[#F4F1EA] cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {(["All", ...WARDROBE_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setRackCategory(cat)}
                  className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    rackCategory === cat
                      ? "bg-[#171614] dark:bg-[#F4F1EA] text-[#FAF9F6] dark:text-[#111110]"
                      : "bg-[#F2EFE9] dark:bg-[#262421] text-[#635E56] dark:text-[#A39D93] hover:text-[#171614] dark:hover:text-[#F4F1EA]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pr-1">
              {rackItems.map((item) => {
                const isActive = selectedIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleItem(item)}
                    className={`text-left rounded-2xl border overflow-hidden transition-all cursor-pointer flex flex-col ${
                      isActive
                        ? "border-[#1D4ED8] dark:border-[#60A5FA] ring-1 ring-[#1D4ED8] dark:ring-[#60A5FA] bg-[#EFF6FF]/30 dark:bg-[#1E3A8A]/20"
                        : "border-[#E6E2DA] dark:border-[#2E2B27] bg-[#FAF9F6] dark:bg-[#111110] hover:border-[#171614] dark:hover:border-[#F4F1EA]"
                    }`}
                  >
                    <div className="relative aspect-[3/4] w-full bg-[#FAF9F6] overflow-hidden">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      {isActive && (
                        <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6] text-white flex items-center justify-center">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                    <div className="p-2.5">
                      <p className="text-[11px] text-[#635E56] dark:text-[#A39D93] truncate">
                        {item.category}
                      </p>
                      <p className="text-xs font-medium text-[#171614] dark:text-[#F4F1EA] truncate">
                        {item.name}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
