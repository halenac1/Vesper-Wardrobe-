import React, { useEffect, useState } from "react";
import {
  MapPin,
  Search,
  CloudSun,
  UserCheck,
  Loader2,
  Bookmark,
  Check,
  AlertCircle,
  Wind,
  Droplets,
  Sun,
  Share2,
} from "lucide-react";
import type {
  FeedPost,
  OutfitSuggestion,
  SavedOutfit,
  WardrobeItem,
  WeatherSnapshot,
} from "../types/wardrobe";

interface WeatherOutfitViewProps {
  items: WardrobeItem[];
  weather: WeatherSnapshot | null;
  onUpdateWeather: (w: WeatherSnapshot) => void;
  onSaveOutfit: (look: SavedOutfit) => void;
  onPostToFeed: (post: Omit<FeedPost, "id" | "likes" | "createdAt">) => void;
  onTryOnOutfit: (itemIds: string[]) => void;
}

const OCCASIONS = [
  "Everyday",
  "Work & Studio",
  "Evening Out",
  "Travel",
  "Weekend Walk",
] as const;

export function WeatherOutfitView({
  items,
  weather,
  onUpdateWeather,
  onSaveOutfit,
  onPostToFeed,
  onTryOnOutfit,
}: WeatherOutfitViewProps) {
  const [cityInput, setCityInput] = useState("");
  const [unit, setUnit] = useState<"F" | "C">("F");
  const [occasion, setOccasion] = useState<string>("Everyday");
  const [isLoadingWeather, setIsLoadingWeather] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<OutfitSuggestion[]>([]);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [postedIds, setPostedIds] = useState<Record<string, boolean>>({});

  async function fetchWeatherByCity(city: string) {
    setIsLoadingWeather(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/weather?city=${encodeURIComponent(city)}`);
      const data = (await res.json()) as WeatherSnapshot & { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not load weather.");
      onUpdateWeather(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load weather.");
    } finally {
      setIsLoadingWeather(false);
    }
  }

  async function fetchWeatherByCoords(lat: number, lon: number) {
    setIsLoadingWeather(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/weather?lat=${lat}&lon=${lon}`);
      const data = (await res.json()) as WeatherSnapshot & { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not load weather.");
      onUpdateWeather(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load weather.");
    } finally {
      setIsLoadingWeather(false);
    }
  }

  useEffect(() => {
    if (!weather) {
      void fetchWeatherByCity("Cupertino");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setErrorMsg("Geolocation is unavailable in this browser. Search by city instead.");
      return;
    }
    setIsLoadingWeather(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setIsLoadingWeather(false);
        setErrorMsg("Location permission declined. Enter any city name above.");
      },
      { timeout: 8000 }
    );
  }

  async function handleGenerateOutfits() {
    if (!weather) return;
    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const compactWardrobe = items.map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        primaryColor: item.primaryColor,
        material: item.material,
        weatherTier: item.weatherTier,
        minTempF: item.minTempF,
        maxTempF: item.maxTempF,
        formality: item.formality,
      }));

      const res = await fetch("/api/outfits/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weather,
          occasion,
          wardrobeItems: compactWardrobe,
        }),
      });

      const payload = (await res.json()) as {
        outfits?: Array<Omit<OutfitSuggestion, "id">>;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(payload.error || "Unable to generate outfit suggestions.");
      }

      const validItemIds = new Set(items.map((i) => i.id));
      const cleanOutfits: OutfitSuggestion[] = (payload.outfits ?? []).map((o, idx) => ({
        id: `outfit-${Date.now()}-${idx}`,
        outfitTitle: o.outfitTitle,
        itemIds: o.itemIds.filter((id) => validItemIds.has(id)),
        weatherRationale: o.weatherRationale,
        layeringTip: o.layeringTip,
        occasionFit: o.occasionFit,
      }));

      setSuggestions(cleanOutfits);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not generate outfits."
      );
    } finally {
      setIsGenerating(false);
    }
  }

  function handleSaveSuggestion(outfit: OutfitSuggestion) {
    onSaveOutfit({
      id: `saved-${Date.now()}`,
      title: outfit.outfitTitle,
      itemIds: outfit.itemIds,
      occasion,
      weatherNote: weather
        ? `${weather.locationName} · ${weather.temperatureF}°F ${weather.conditionLabel}`
        : undefined,
      createdAt: new Date().toISOString(),
    });
    setSavedIds((prev) => ({ ...prev, [outfit.id]: true }));
  }

  function handlePostSuggestion(outfit: OutfitSuggestion) {
    const firstPiece = items.find((i) => outfit.itemIds.includes(i.id));
    onPostToFeed({
      title: outfit.outfitTitle,
      caption: `${outfit.weatherRationale} ${outfit.layeringTip}`.trim(),
      authorName: "You",
      authorHandle: "@mycloset",
      occasion,
      weatherNote: weather
        ? `${weather.temperatureF}°F · ${weather.conditionLabel}`
        : undefined,
      itemIds: outfit.itemIds,
      coverImageUrl: firstPiece?.imageUrl,
      likedByMe: false,
      savedByMe: true,
      isMine: true,
    });
    setPostedIds((prev) => ({ ...prev, [outfit.id]: true }));
  }

  const displayTemp = (f?: number, c?: number) =>
    unit === "F" ? `${f ?? "--"}°F` : `${c ?? "--"}°C`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 pb-24 md:pb-14 space-y-8">
      <header className="border-b border-[#E6E2DA] dark:border-[#2E2B27] pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
            Weather-Calibrated Styling
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#171614] dark:text-[#F4F1EA] tracking-tight text-balance">
            Outfits tailored to today’s forecast and your actual closet.
          </h1>
        </div>

        {/* City Search & GPS */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (cityInput.trim()) void fetchWeatherByCity(cityInput.trim());
          }}
          className="flex flex-wrap items-center gap-2.5 shrink-0"
        >
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-[#7A746B] dark:text-[#A39D93] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              placeholder="Search city (e.g. Tokyo)"
              aria-label="Search weather city"
              className="w-full min-h-[44px] pl-9 pr-3 py-2 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA] placeholder:text-[#7A746B] dark:placeholder:text-[#8A847A] focus:outline-none focus:border-[#171614] dark:focus:border-[#F4F1EA]"
            />
          </div>
          <button
            type="submit"
            disabled={isLoadingWeather}
            className="min-h-[44px] px-4 py-2 bg-[#F2EFE9] dark:bg-[#262421] hover:bg-[#E6E2DA] dark:hover:bg-[#322F2B] text-[#171614] dark:text-[#F4F1EA] text-sm font-medium rounded-xl cursor-pointer whitespace-nowrap"
          >
            Update
          </button>
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={isLoadingWeather}
            title="Use current GPS location"
            className="min-h-[44px] px-3.5 py-2 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] hover:border-[#171614] dark:hover:border-[#F4F1EA] text-[#171614] dark:text-[#F4F1EA] text-sm font-medium rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <MapPin className="w-4 h-4" />
            Locate
          </button>
        </form>
      </header>

      {/* Live Weather Summary Strip */}
      <section className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-3xl p-5 sm:p-7">
        {isLoadingWeather && !weather ? (
          <div className="py-8 flex items-center justify-center gap-2 text-sm text-[#635E56] dark:text-[#A39D93]">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading local forecast...
          </div>
        ) : weather ? (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div>
                <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
                  {weather.locationName} · {weather.conditionLabel}
                </p>
                <div className="flex items-baseline gap-3 mt-1">
                  <span className="font-mono tabular-nums text-4xl sm:text-5xl font-medium text-[#171614] dark:text-[#F4F1EA]">
                    {displayTemp(weather.temperatureF, weather.temperatureC)}
                  </span>
                  <span className="text-sm text-[#635E56] dark:text-[#A39D93] font-mono tabular-nums">
                    Feels {displayTemp(weather.feelsLikeF, weather.feelsLikeC)}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 border-t lg:border-t-0 pt-4 lg:pt-0 border-[#F2EFE9] dark:border-[#2E2B27]">
              <div>
                <p className="text-xs text-[#635E56] dark:text-[#A39D93]">High / Low</p>
                <p className="font-mono tabular-nums text-sm font-medium text-[#171614] dark:text-[#F4F1EA] mt-0.5">
                  {displayTemp(weather.highF, weather.highC)} /{" "}
                  {displayTemp(weather.lowF, weather.lowC)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#635E56] dark:text-[#A39D93] flex items-center gap-1">
                  <Droplets className="w-3.5 h-3.5" /> Precip
                </p>
                <p className="font-mono tabular-nums text-sm font-medium text-[#171614] dark:text-[#F4F1EA] mt-0.5">
                  {weather.precipitationChance}%
                </p>
              </div>
              <div>
                <p className="text-xs text-[#635E56] dark:text-[#A39D93] flex items-center gap-1">
                  <Wind className="w-3.5 h-3.5" /> Wind
                </p>
                <p className="font-mono tabular-nums text-sm font-medium text-[#171614] dark:text-[#F4F1EA] mt-0.5">
                  {weather.windMph} mph
                </p>
              </div>
              <div>
                <p className="text-xs text-[#635E56] dark:text-[#A39D93] flex items-center gap-1">
                  <Sun className="w-3.5 h-3.5" /> UV Index
                </p>
                <div className="flex items-center justify-between gap-2 mt-0.5">
                  <span className="font-mono tabular-nums text-sm font-medium text-[#171614] dark:text-[#F4F1EA]">
                    {weather.uvIndex}
                  </span>
                  <button
                    type="button"
                    onClick={() => setUnit((u) => (u === "F" ? "C" : "F"))}
                    className="text-xs font-mono px-2 py-0.5 rounded-md bg-[#F2EFE9] dark:bg-[#262421] text-[#171614] dark:text-[#F4F1EA] hover:bg-[#E6E2DA] dark:hover:bg-[#322F2B] cursor-pointer"
                  >
                    °{unit}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      {/* Occasion Selector & Generate CTA */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {OCCASIONS.map((occ) => {
            const active = occasion === occ;
            return (
              <button
                key={occ}
                type="button"
                onClick={() => setOccasion(occ)}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? "bg-[#171614] text-[#FAF9F6] dark:bg-[#F4F1EA] dark:text-[#111110]"
                    : "bg-[#F2EFE9] dark:bg-[#262421] text-[#635E56] dark:text-[#A39D93] hover:text-[#171614] dark:hover:text-[#F4F1EA]"
                }`}
              >
                {occ}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleGenerateOutfits}
          disabled={isGenerating || !weather || items.length === 0}
          className="min-h-[46px] px-6 py-2.5 bg-[#1D4ED8] dark:bg-[#3B82F6] hover:opacity-95 text-white text-sm font-medium rounded-xl inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50 shrink-0"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Curating Outfits...
            </>
          ) : (
            <>
              <CloudSun className="w-4 h-4" />
              Generate Weather Outfits
            </>
          )}
        </button>
      </section>

      {errorMsg && (
        <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-2xl p-4 flex items-start gap-3 text-sm text-red-900 dark:text-red-200">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <p>{errorMsg}</p>
        </div>
      )}

      {/* Outfit Suggestions Grid */}
      {suggestions.length === 0 && !isGenerating ? (
        <div className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-3xl p-8 sm:p-10 text-center space-y-2">
          <h2 className="font-editorial text-2xl text-[#171614] dark:text-[#F4F1EA]">
            Ready to style your {items.length}-piece wardrobe
          </h2>
          <p className="text-sm text-[#635E56] dark:text-[#A39D93] max-w-lg mx-auto">
            Choose an occasion above and tap Generate Weather Outfits to assemble layered combinations calibrated to {weather ? `${weather.locationName} (${displayTemp(weather.temperatureF, weather.temperatureC)})` : "your local forecast"}.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {suggestions.map((outfit) => {
            const matchedItems = items.filter((it) =>
              outfit.itemIds.includes(it.id)
            );
            const isSaved = Boolean(savedIds[outfit.id]);

            return (
              <article
                key={outfit.id}
                className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-3xl p-5 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div>
                    <p className="text-xs text-[#635E56] dark:text-[#A39D93]">
                      {occasion} · {matchedItems.length} pieces
                    </p>
                    <h3 className="font-editorial text-2xl text-[#171614] dark:text-[#F4F1EA] mt-0.5">
                      {outfit.outfitTitle}
                    </h3>
                  </div>

                  {/* Garment Mosaic */}
                  <div className="grid grid-cols-3 gap-2.5">
                    {matchedItems.map((piece) => (
                      <div
                        key={piece.id}
                        className="rounded-xl overflow-hidden bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] flex flex-col"
                      >
                        <div className="aspect-[3/4] overflow-hidden bg-[#FAF9F6]">
                          <img
                            src={piece.imageUrl}
                            alt={piece.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <p className="px-2 py-1.5 text-[11px] font-medium text-[#171614] dark:text-[#F4F1EA] truncate">
                          {piece.name}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2.5 text-sm border-t border-[#F2EFE9] dark:border-[#2E2B27] pt-3.5">
                    <div>
                      <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
                        Weather Rationale
                      </p>
                      <p className="text-[#171614] dark:text-[#F4F1EA] mt-0.5 leading-relaxed">
                        {outfit.weatherRationale}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
                        Layering & Styling
                      </p>
                      <p className="text-[#635E56] dark:text-[#A39D93] mt-0.5 leading-relaxed">
                        {outfit.layeringTip}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F2EFE9] dark:border-[#2E2B27]">
                  <button
                    type="button"
                    onClick={() => onTryOnOutfit(outfit.itemIds)}
                    className="flex-1 min-h-[44px] px-3.5 py-2 bg-[#171614] dark:bg-[#F4F1EA] hover:opacity-90 text-[#FAF9F6] dark:text-[#111110] text-sm font-medium rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <UserCheck className="w-4 h-4" />
                    Try On
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveSuggestion(outfit)}
                    disabled={isSaved}
                    aria-label="Save look"
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      isSaved
                        ? "bg-[#F2EFE9] dark:bg-[#262421] border-[#E6E2DA] dark:border-[#2E2B27] text-[#171614] dark:text-[#F4F1EA]"
                        : "bg-white dark:bg-[#1B1A18] border-[#E6E2DA] dark:border-[#2E2B27] hover:border-[#171614] dark:hover:border-[#F4F1EA] text-[#171614] dark:text-[#F4F1EA]"
                    }`}
                  >
                    {isSaved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                    {isSaved ? "Saved" : "Save"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePostSuggestion(outfit)}
                    disabled={Boolean(postedIds[outfit.id])}
                    aria-label="Post look to feed"
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      postedIds[outfit.id]
                        ? "bg-[#F2EFE9] dark:bg-[#262421] border-[#E6E2DA] dark:border-[#2E2B27] text-[#171614] dark:text-[#F4F1EA]"
                        : "bg-white dark:bg-[#1B1A18] border-[#E6E2DA] dark:border-[#2E2B27] hover:border-[#171614] dark:hover:border-[#F4F1EA] text-[#171614] dark:text-[#F4F1EA]"
                    }`}
                  >
                    {postedIds[outfit.id] ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                    {postedIds[outfit.id] ? "Posted" : "Post"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
