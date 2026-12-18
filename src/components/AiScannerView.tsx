import React, { useRef, useState } from "react";
import {
  Camera,
  Upload,
  Loader2,
  Check,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import {
  WARDROBE_CATEGORIES,
  type DetectedGarment,
  type WardrobeCategory,
  type WardrobeItem,
} from "../types/wardrobe";
import { cropBoundingBox, fileToOptimizedDataUrl } from "../utils/imageCrop";

interface AiScannerViewProps {
  onAddItems: (newItems: WardrobeItem[]) => void;
  onDone: () => void;
}

export function AiScannerView({ onAddItems, onDone }: AiScannerViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [sourcePreview, setSourcePreview] = useState<string>("");
  const [optionalHint, setOptionalHint] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [detected, setDetected] = useState<DetectedGarment[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  async function processFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setErrorMsg("Please choose an image file (JPEG, PNG, or WebP).");
      return;
    }

    setErrorMsg(null);
    setDetected([]);
    setIsScanning(true);

    try {
      const { dataUrl, mimeType } = await fileToOptimizedDataUrl(file, 1280, 0.88);
      setSourcePreview(dataUrl);

      const res = await fetch("/api/wardrobe/identify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType,
          hint: optionalHint.trim() || undefined,
        }),
      });

      const payload = (await res.json()) as {
        items?: Array<Omit<DetectedGarment, "tempId" | "croppedImageUrl" | "selected">>;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(payload.error || "Unable to identify items in this image.");
      }

      const rawItems = payload.items ?? [];
      if (rawItems.length === 0) {
        throw new Error(
          "No clothing or accessories were detected. Try a clearer photo with even lighting."
        );
      }

      const croppedResults = await Promise.all(
        rawItems.map(async (item, idx) => {
          const croppedUrl = await cropBoundingBox(dataUrl, item.boundingBox);
          return {
            ...item,
            tempId: `scan-${Date.now()}-${idx}`,
            croppedImageUrl: croppedUrl,
            selected: true,
          } satisfies DetectedGarment;
        })
      );

      setDetected(croppedResults);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to analyze photo."
      );
    } finally {
      setIsScanning(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = "";
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  function updateDetected(
    tempId: string,
    patch: Partial<DetectedGarment>
  ) {
    setDetected((prev) =>
      prev.map((d) => (d.tempId === tempId ? { ...d, ...patch } : d))
    );
  }

  function handleSaveSelected() {
    const chosen = detected.filter((d) => d.selected);
    if (chosen.length === 0) return;

    const now = new Date().toISOString();
    const newItems: WardrobeItem[] = chosen.map((item, idx) => ({
      id: `item-${Date.now()}-${idx}`,
      name: item.name.trim() || item.subcategory,
      category: item.category,
      subcategory: item.subcategory,
      primaryColor: item.primaryColor,
      colorHex: item.colorHex || "#171614",
      material: item.material,
      pattern: item.pattern,
      source: item.source?.trim() || "",
      weatherTier: item.weatherTier,
      minTempF: Number(item.minTempF) || 40,
      maxTempF: Number(item.maxTempF) || 75,
      formality: item.formality,
      stylingNotes: item.stylingNotes,
      imageUrl: item.croppedImageUrl,
      createdAt: now,
    }));

    onAddItems(newItems);
    onDone();
  }

  const selectedCount = detected.filter((d) => d.selected).length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-6 pb-24 md:pb-14 space-y-8">
      <header className="border-b border-[#E6E2DA] dark:border-[#2E2B27] pb-6 space-y-2 max-w-2xl">
        <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
          AI Vision Cataloger
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl text-[#171614] dark:text-[#F4F1EA] tracking-tight text-balance">
          Identify clothes and accessories from any photo.
        </h1>
        <p className="text-sm sm:text-base text-[#635E56] dark:text-[#A39D93]">
          Snap a single piece, a flat-lay, or a full mirror outfit. Vesper automatically isolates each garment and accessory, detects fabric and weather fit, and files them into your closet.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Upload & Camera Zone */}
        <section className="lg:col-span-5 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`relative rounded-3xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors bg-white dark:bg-[#1B1A18] ${
              isDragging
                ? "border-[#1D4ED8] bg-[#EFF6FF]/40 dark:border-[#3B82F6] dark:bg-[#1E3A8A]/20"
                : "border-[#D6D0C4] dark:border-[#3A3631] hover:border-[#171614] dark:hover:border-[#F4F1EA]"
            }`}
          >
            {sourcePreview ? (
              <div className="space-y-4">
                <div className="aspect-[3/4] max-h-80 mx-auto rounded-2xl overflow-hidden bg-[#FAF9F6] border border-[#E6E2DA] dark:border-[#2E2B27]">
                  <img
                    src={sourcePreview}
                    alt="Uploaded garment preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isScanning}
                    className="min-h-[44px] px-4 py-2 bg-[#F2EFE9] dark:bg-[#262421] hover:bg-[#E6E2DA] dark:hover:bg-[#322F2B] text-[#171614] dark:text-[#F4F1EA] text-sm font-medium rounded-xl inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Choose Another Photo
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-8 space-y-5">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F2EFE9] dark:bg-[#262421] flex items-center justify-center text-[#171614] dark:text-[#F4F1EA]">
                  <Upload className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-base font-medium text-[#171614] dark:text-[#F4F1EA]">
                    Drop an outfit or garment photo
                  </p>
                  <p className="text-xs text-[#635E56] dark:text-[#A39D93]">
                    Supports shirts, coats, trousers, dresses, shoes, bags, watches, and eyewear
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#171614] dark:bg-[#F4F1EA] text-[#FAF9F6] dark:text-[#111110] text-sm font-medium rounded-xl hover:opacity-90 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    Upload Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#F2EFE9] dark:bg-[#262421] text-[#171614] dark:text-[#F4F1EA] text-sm font-medium rounded-xl hover:bg-[#E6E2DA] dark:hover:bg-[#322F2B] inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    Take Photo
                  </button>
                </div>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-2xl p-4 space-y-2">
            <label
              htmlFor="scan-hint"
              className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93]"
            >
              Optional context (e.g., fabric or brand)
            </label>
            <input
              id="scan-hint"
              type="text"
              value={optionalHint}
              onChange={(e) => setOptionalHint(e.target.value)}
              placeholder="e.g., Cashmere blend, waterproof shell..."
              className="w-full min-h-[42px] px-3 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA] placeholder:text-[#7A746B] dark:placeholder:text-[#8A847A] focus:outline-none focus:border-[#171614] dark:focus:border-[#F4F1EA]"
            />
          </div>
        </section>

        {/* AI Detection Results */}
        <section className="lg:col-span-7 space-y-4">
          {isScanning && (
            <div className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-2xl p-10 text-center space-y-3">
              <Loader2 className="w-7 h-7 animate-spin mx-auto text-[#171614] dark:text-[#F4F1EA]" />
              <p className="font-editorial text-xl text-[#171614] dark:text-[#F4F1EA]">
                Identifying garments & accessories...
              </p>
              <p className="text-sm text-[#635E56] dark:text-[#A39D93]">
                Detecting silhouettes, materials, color tones, and ideal temperature ranges.
              </p>
            </div>
          )}

          {errorMsg && (
            <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-2xl p-4 flex items-start gap-3 text-sm text-red-900 dark:text-red-200">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-medium">Scan could not be completed</p>
                <p className="text-red-800 dark:text-red-300">{errorMsg}</p>
              </div>
            </div>
          )}

          {!isScanning && detected.length === 0 && !errorMsg && (
            <div className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-2xl p-8 space-y-4">
              <h2 className="font-editorial text-2xl text-[#171614] dark:text-[#F4F1EA]">
                How AI Cataloging Works
              </h2>
              <div className="divide-y divide-[#F2EFE9] dark:divide-[#2E2B27] text-sm">
                <div className="py-3">
                  <p className="font-medium text-[#171614] dark:text-[#F4F1EA]">
                    01. Multi-Piece Recognition
                  </p>
                  <p className="text-[#635E56] dark:text-[#A39D93] mt-0.5">
                    Upload a mirror selfie or flat-lay and Vesper isolates each coat, top, pant, shoe, bag, and accessory automatically.
                  </p>
                </div>
                <div className="py-3">
                  <p className="font-medium text-[#171614] dark:text-[#F4F1EA]">
                    02. Smart Category, Origin & Weather Tagging
                  </p>
                  <p className="text-[#635E56] dark:text-[#A39D93] mt-0.5">
                    Fabric weight, color, store origin, and comfortable °F range are editable right before saving.
                  </p>
                </div>
                <div className="py-3">
                  <p className="font-medium text-[#171614] dark:text-[#F4F1EA]">
                    03. Ready for Virtual Try-On
                  </p>
                  <p className="text-[#635E56] dark:text-[#A39D93] mt-0.5">
                    Every saved item becomes an interactive layer inside Try-On Studio.
                  </p>
                </div>
              </div>
            </div>
          )}

          {!isScanning && detected.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-editorial text-2xl text-[#171614] dark:text-[#F4F1EA]">
                    Detected Pieces ({detected.length})
                  </h2>
                  <p className="text-xs text-[#635E56] dark:text-[#A39D93]">
                    Review categories and where each piece is from before saving
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSaveSelected}
                  disabled={selectedCount === 0}
                  className="min-h-[44px] px-5 py-2 bg-[#1D4ED8] dark:bg-[#3B82F6] hover:opacity-95 text-white text-sm font-medium rounded-xl inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  Save {selectedCount} {selectedCount === 1 ? "Item" : "Items"} to Closet
                </button>
              </div>

              <div className="space-y-4">
                {detected.map((item) => (
                  <div
                    key={item.tempId}
                    className={`bg-white dark:bg-[#1B1A18] border rounded-2xl p-4 transition-colors ${
                      item.selected
                        ? "border-[#171614] dark:border-[#F4F1EA]"
                        : "border-[#E6E2DA] dark:border-[#2E2B27] opacity-65"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row gap-4">
                      <div className="w-28 sm:w-32 aspect-[3/4] shrink-0 rounded-xl overflow-hidden bg-[#FAF9F6] border border-[#E6E2DA] dark:border-[#2E2B27] mx-auto sm:mx-0">
                        <img
                          src={item.croppedImageUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="flex-1 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1">
                            <input
                              type="text"
                              value={item.name}
                              onChange={(e) =>
                                updateDetected(item.tempId, { name: e.target.value })
                              }
                              aria-label="Detected item name"
                              className="w-full font-semibold text-base text-[#171614] dark:text-[#F4F1EA] bg-transparent border-b border-transparent focus:border-[#171614] dark:focus:border-[#F4F1EA] focus:outline-none pb-0.5"
                            />
                            <p className="text-xs text-[#635E56] dark:text-[#A39D93] mt-0.5">
                              {item.subcategory} · {item.primaryColor} · {item.material} ·{" "}
                              <span className="font-mono tabular-nums">
                                {item.minTempF}°–{item.maxTempF}°F
                              </span>
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              updateDetected(item.tempId, { selected: !item.selected })
                            }
                            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium shrink-0 cursor-pointer ${
                              item.selected
                                ? "bg-[#171614] text-[#FAF9F6] dark:bg-[#F4F1EA] dark:text-[#111110]"
                                : "bg-[#F2EFE9] dark:bg-[#262421] text-[#635E56] dark:text-[#A39D93]"
                            }`}
                          >
                            {item.selected ? "Included" : "Skipped"}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs text-[#635E56] dark:text-[#A39D93] mb-1">
                              Category
                            </label>
                            <select
                              value={item.category}
                              onChange={(e) =>
                                updateDetected(item.tempId, {
                                  category: e.target.value as WardrobeCategory,
                                })
                              }
                              className="w-full min-h-[40px] px-3 py-1.5 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                            >
                              {WARDROBE_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs text-[#635E56] dark:text-[#A39D93] mb-1">
                              Where is it from?
                            </label>
                            <input
                              type="text"
                              value={item.source || ""}
                              onChange={(e) =>
                                updateDetected(item.tempId, { source: e.target.value })
                              }
                              placeholder="e.g. COS, Zara, Vintage"
                              className="w-full min-h-[40px] px-3 py-1.5 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA] placeholder:text-[#7A746B] dark:placeholder:text-[#8A847A]"
                            />
                          </div>

                          <div>
                            <label className="block text-xs text-[#635E56] dark:text-[#A39D93] mb-1">
                              Weather Tier
                            </label>
                            <div className="min-h-[40px] px-3 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA] flex items-center justify-between">
                              <span>{item.weatherTier}</span>
                              <span className="text-xs text-[#635E56] dark:text-[#A39D93] font-mono tabular-nums">
                                {Math.round(item.confidence * 100)}%
                              </span>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-[#635E56] dark:text-[#A39D93]">
                          {item.stylingNotes}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
