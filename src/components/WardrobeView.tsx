import React, { useMemo, useState } from "react";
import {
  Search,
  Shirt,
  Heart,
  Trash2,
  X,
  Check,
  UserCheck,
  Plus,
  Share2,
} from "lucide-react";
import {
  WARDROBE_CATEGORIES,
  type FormalityLevel,
  type SavedOutfit,
  type WardrobeCategory,
  type WardrobeItem,
  type WeatherTier,
} from "../types/wardrobe";

interface WardrobeViewProps {
  items: WardrobeItem[];
  savedOutfits: SavedOutfit[];
  onUpdateItem: (updated: WardrobeItem) => void;
  onDeleteItem: (id: string) => void;
  onDeleteSavedOutfit: (id: string) => void;
  onPostSavedOutfitToFeed: (look: SavedOutfit) => void;
  onOpenScanner: () => void;
  onTryOnItem: (itemIds: string[]) => void;
}

const WEATHER_TIERS: WeatherTier[] = [
  "All-Season",
  "Warm",
  "Mild",
  "Cool",
  "Cold",
  "Rain-Ready",
];

const FORMALITY_LEVELS: FormalityLevel[] = [
  "Casual",
  "Smart Casual",
  "Formal",
  "Athletic",
];

function GarmentImage({
  src,
  alt,
  category,
}: {
  src: string;
  alt: string;
  category: WardrobeCategory;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#F2EFE9] dark:bg-[#262421] text-[#635E56] dark:text-[#A39D93] p-4 text-center">
        <Shirt className="w-8 h-8 mb-2 stroke-[1.5]" />
        <span className="text-xs font-medium">{category}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
    />
  );
}

export function WardrobeView({
  items,
  savedOutfits,
  onUpdateItem,
  onDeleteItem,
  onDeleteSavedOutfit,
  onPostSavedOutfitToFeed,
  onOpenScanner,
  onTryOnItem,
}: WardrobeViewProps) {
  const [activeCategory, setActiveCategory] = useState<WardrobeCategory | "All">("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [showSavedLooks, setShowSavedLooks] = useState(false);
  const [editingItem, setEditingItem] = useState<WardrobeItem | null>(null);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: items.length };
    for (const cat of WARDROBE_CATEGORIES) {
      counts[cat] = 0;
    }
    for (const item of items) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const catMatch = activeCategory === "All" || item.category === activeCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.subcategory.toLowerCase().includes(q) ||
        item.primaryColor.toLowerCase().includes(q) ||
        item.material.toLowerCase().includes(q) ||
        (item.source || "").toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [items, activeCategory, searchQuery]);

  const handleToggleFavorite = (e: React.MouseEvent, item: WardrobeItem) => {
    e.stopPropagation();
    onUpdateItem({ ...item, favorite: !item.favorite });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 pb-24 md:pb-14 space-y-8">
      {/* Editorial Hero / Summary Header */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#E6E2DA] dark:border-[#2E2B27] pb-7">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-[#635E56] dark:text-[#A39D93]">
            Personal Archive · {items.length} cataloged pieces
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl lg:text-[2.75rem] leading-[1.12] tracking-tight text-[#171614] dark:text-[#F4F1EA] text-balance">
            Your closet, organized by intelligence and ready for every forecast.
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowSavedLooks((v) => !v)}
            className={`min-h-[44px] px-4 py-2 text-sm font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showSavedLooks
                ? "bg-[#171614] text-[#FAF9F6] border-[#171614] dark:bg-[#F4F1EA] dark:text-[#111110] dark:border-[#F4F1EA]"
                : "bg-white dark:bg-[#1B1A18] text-[#171614] dark:text-[#F4F1EA] border-[#E6E2DA] dark:border-[#2E2B27] hover:border-[#171614] dark:hover:border-[#F4F1EA]"
            }`}
          >
            Saved Looks ({savedOutfits.length})
          </button>
          <button
            type="button"
            onClick={onOpenScanner}
            className="min-h-[44px] px-5 py-2 bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-sm font-medium rounded-xl hover:bg-[#1E40AF] dark:hover:bg-[#2563EB] active:scale-[0.98] transition-all inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Clothes or Accessories
          </button>
        </div>
      </section>

      {/* Saved Outfits Section (Expandable) */}
      {showSavedLooks && (
        <section className="space-y-4 border-b border-[#E6E2DA] dark:border-[#2E2B27] pb-8">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-2xl text-[#171614] dark:text-[#F4F1EA]">
              Saved Looks
            </h2>
            <button
              type="button"
              onClick={() => setShowSavedLooks(false)}
              className="text-sm text-[#635E56] dark:text-[#A39D93] hover:text-[#171614] dark:hover:text-[#F4F1EA] cursor-pointer"
            >
              Close
            </button>
          </div>
          {savedOutfits.length === 0 ? (
            <div className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-2xl p-6 text-sm text-[#635E56] dark:text-[#A39D93]">
              No saved outfits yet. Generate weather looks or assemble a look in Try-On Studio to save it here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {savedOutfits.map((look) => {
                const lookItems = items.filter((it) => look.itemIds.includes(it.id));
                return (
                  <div
                    key={look.id}
                    className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-2xl p-4 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-medium text-base text-[#171614] dark:text-[#F4F1EA]">
                            {look.title}
                          </h3>
                          <p className="text-xs text-[#635E56] dark:text-[#A39D93] mt-0.5">
                            {look.occasion} · {lookItems.length} pieces
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteSavedOutfit(look.id)}
                          aria-label={`Remove ${look.title}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#7A746B] dark:text-[#A39D93] hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {look.snapshotDataUrl ? (
                        <div className="aspect-[3/4] max-h-56 w-full overflow-hidden rounded-xl bg-[#FAF9F6] border border-[#E6E2DA] dark:border-[#2E2B27]">
                          <img
                            src={look.snapshotDataUrl}
                            alt={look.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="grid grid-cols-4 gap-2">
                          {lookItems.slice(0, 4).map((piece) => (
                            <div
                              key={piece.id}
                              className="aspect-[3/4] rounded-lg overflow-hidden bg-[#FAF9F6] border border-[#E6E2DA] dark:border-[#2E2B27]"
                            >
                              <img
                                src={piece.imageUrl}
                                alt={piece.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onTryOnItem(look.itemIds)}
                        className="flex-1 min-h-[42px] px-3 py-2 bg-[#F2EFE9] dark:bg-[#262421] hover:bg-[#E6E2DA] dark:hover:bg-[#322F2B] text-[#171614] dark:text-[#F4F1EA] text-sm font-medium rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <UserCheck className="w-4 h-4" />
                        Try On
                      </button>
                      <button
                        type="button"
                        onClick={() => onPostSavedOutfitToFeed(look)}
                        className="min-h-[42px] px-3.5 py-2 bg-[#171614] dark:bg-[#F4F1EA] hover:opacity-90 text-[#FAF9F6] dark:text-[#111110] text-sm font-medium rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Share2 className="w-4 h-4" />
                        Post
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Search & Category Segmented Filter Bar */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative w-full md:max-w-sm">
            <Search className="w-4 h-4 text-[#7A746B] dark:text-[#A39D93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search garments, stores, colors..."
              aria-label="Search wardrobe"
              className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA] placeholder:text-[#7A746B] dark:placeholder:text-[#8A847A] focus:outline-none focus:border-[#171614] dark:focus:border-[#F4F1EA]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {(["All", ...WARDROBE_CATEGORIES] as const).map((cat) => {
              const active = activeCategory === cat;
              const count = categoryCounts[cat] ?? 0;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? "bg-[#171614] text-[#FAF9F6] dark:bg-[#F4F1EA] dark:text-[#111110]"
                      : "bg-[#F2EFE9] dark:bg-[#262421] text-[#635E56] dark:text-[#A39D93] hover:text-[#171614] dark:hover:text-[#F4F1EA]"
                  }`}
                >
                  {cat} <span className="font-mono tabular-nums opacity-75">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Wardrobe Grid */}
        {filteredItems.length === 0 ? (
          <div className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-2xl p-10 text-center space-y-3">
            <p className="font-editorial text-xl text-[#171614] dark:text-[#F4F1EA]">
              No matching pieces in this category
            </p>
            <p className="text-sm text-[#635E56] dark:text-[#A39D93] max-w-md mx-auto">
              Upload a photo in AI Scanner to automatically detect and categorize new clothes, shoes, bags, or accessories.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenScanner}
                className="min-h-[44px] px-5 py-2 bg-[#171614] dark:bg-[#F4F1EA] text-[#FAF9F6] dark:text-[#111110] text-sm font-medium rounded-xl hover:opacity-90 cursor-pointer"
              >
                Scan New Item
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {filteredItems.map((item) => (
              <article
                key={item.id}
                onClick={() => setEditingItem(item)}
                className="group bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-2xl overflow-hidden cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md flex flex-col"
              >
                <div className="relative aspect-[3/4] bg-[#FAF9F6] overflow-hidden">
                  <GarmentImage
                    src={item.imageUrl}
                    alt={item.name}
                    category={item.category}
                  />
                  <button
                    type="button"
                    onClick={(e) => handleToggleFavorite(e, item)}
                    aria-label={item.favorite ? "Remove from favorites" : "Favorite item"}
                    className="absolute top-2.5 right-2.5 min-h-[38px] min-w-[38px] rounded-full bg-white/90 backdrop-blur-sm border border-[#E6E2DA] flex items-center justify-center text-[#171614] hover:bg-white cursor-pointer"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        item.favorite ? "fill-[#171614] text-[#171614]" : "text-[#635E56]"
                      }`}
                    />
                  </button>
                </div>

                <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs text-[#635E56] dark:text-[#A39D93] truncate">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.source || item.primaryColor}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-semibold text-[#171614] dark:text-[#F4F1EA] leading-snug mt-1 line-clamp-2">
                      {item.name}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-[#F2EFE9] dark:border-[#2E2B27] text-xs text-[#635E56] dark:text-[#A39D93]">
                    <span className="truncate">
                      {item.primaryColor} · {item.material} · <span className="font-mono tabular-nums">{item.minTempF}°–{item.maxTempF}°F</span>
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Garment Inspector / Re-categorize Modal Sheet */}
      {editingItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingItem.name}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-6"
          onClick={() => setEditingItem(null)}
        >
          <div
            className="bg-white dark:bg-[#1B1A18] w-full md:max-w-2xl rounded-t-3xl md:rounded-3xl border border-[#E6E2DA] dark:border-[#2E2B27] overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="md:hidden w-10 h-1.5 bg-[#D6D0C4] dark:bg-[#3A3631] rounded-full mx-auto mt-3" />

            <div className="px-5 sm:px-6 py-4 border-b border-[#E6E2DA] dark:border-[#2E2B27] flex items-center justify-between">
              <div>
                <p className="text-xs text-[#635E56] dark:text-[#A39D93]">
                  {editingItem.subcategory} · {editingItem.formality}
                </p>
                <h2 className="font-editorial text-xl text-[#171614] dark:text-[#F4F1EA]">
                  Inspect & Categorize
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                aria-label="Close inspector"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#F2EFE9] dark:hover:bg-[#262421] text-[#171614] dark:text-[#F4F1EA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-5 gap-6">
              <div className="sm:col-span-2 aspect-[3/4] rounded-2xl overflow-hidden bg-[#FAF9F6] border border-[#E6E2DA] dark:border-[#2E2B27]">
                <img
                  src={editingItem.imageUrl}
                  alt={editingItem.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="sm:col-span-3 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                    Item Name
                  </label>
                  <input
                    type="text"
                    value={editingItem.name}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, name: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA] focus:outline-none focus:border-[#171614] dark:focus:border-[#F4F1EA]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                      Category
                    </label>
                    <select
                      value={editingItem.category}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          category: e.target.value as WardrobeCategory,
                        })
                      }
                      className="w-full min-h-[42px] px-3 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                    >
                      {WARDROBE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                      Weather Fit
                    </label>
                    <select
                      value={editingItem.weatherTier}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          weatherTier: e.target.value as WeatherTier,
                        })
                      }
                      className="w-full min-h-[42px] px-3 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                    >
                      {WEATHER_TIERS.map((w) => (
                        <option key={w} value={w}>
                          {w}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                      Color
                    </label>
                    <input
                      type="text"
                      value={editingItem.primaryColor}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          primaryColor: e.target.value,
                        })
                      }
                      className="w-full min-h-[42px] px-3 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                      Formality
                    </label>
                    <select
                      value={editingItem.formality}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          formality: e.target.value as FormalityLevel,
                        })
                      }
                      className="w-full min-h-[42px] px-3 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                    >
                      {FORMALITY_LEVELS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                    Where it&apos;s from (Brand, Store, or Thrift)
                  </label>
                  <input
                    type="text"
                    value={editingItem.source || ""}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        source: e.target.value,
                      })
                    }
                    placeholder="e.g. COS, Uniqlo, Local Vintage"
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA] placeholder:text-[#7A746B] dark:placeholder:text-[#8A847A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                    Material & Styling Notes
                  </label>
                  <p className="text-xs text-[#635E56] dark:text-[#A39D93] mb-1.5">
                    {editingItem.material} · <span className="font-mono tabular-nums">{editingItem.minTempF}°–{editingItem.maxTempF}°F</span>
                  </p>
                  <textarea
                    rows={2}
                    value={editingItem.stylingNotes}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        stylingNotes: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                  />
                </div>
              </div>
            </div>

            <div className="px-5 sm:px-6 py-4 border-t border-[#E6E2DA] dark:border-[#2E2B27] bg-[#FAF9F6] dark:bg-[#111110] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  onDeleteItem(editingItem.id);
                  setEditingItem(null);
                }}
                className="min-h-[44px] px-3.5 py-2 text-sm font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Remove
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateItem(editingItem);
                    onTryOnItem([editingItem.id]);
                    setEditingItem(null);
                  }}
                  className="min-h-[44px] px-4 py-2 bg-[#F2EFE9] dark:bg-[#262421] hover:bg-[#E6E2DA] dark:hover:bg-[#322F2B] text-[#171614] dark:text-[#F4F1EA] text-sm font-medium rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" />
                  Try On
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateItem(editingItem);
                    setEditingItem(null);
                  }}
                  className="min-h-[44px] px-5 py-2 bg-[#171614] dark:bg-[#F4F1EA] hover:opacity-90 text-[#FAF9F6] dark:text-[#111110] text-sm font-medium rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
