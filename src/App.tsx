import { useEffect, useRef, useState } from "react";
import { Sun, Moon, ScanLine, BarChart3 } from "lucide-react";
import { TopNav, type AppTab } from "./components/TopNav";
import { WardrobeView } from "./components/WardrobeView";
import { AiScannerView } from "./components/AiScannerView";
import { WeatherOutfitView } from "./components/WeatherOutfitView";
import { VirtualTryOnView } from "./components/VirtualTryOnView";
import { LookbookFeedView } from "./components/LookbookFeedView";
import { CreatorDashboardView } from "./components/CreatorDashboardView";
import { AccountModal } from "./components/AccountModal";
import {
  STARTER_FEED_POSTS,
  STARTER_WARDROBE,
} from "./data/starterWardrobe";
import type {
  FeedPost,
  SavedOutfit,
  UserAccount,
  WardrobeItem,
  WeatherSnapshot,
} from "./types/wardrobe";

const STORAGE_WARDROBE_KEY = "atelier_wardrobe_items_v1";
const STORAGE_SAVED_LOOKS_KEY = "atelier_saved_looks_v1";
const STORAGE_FEED_POSTS_KEY = "atelier_feed_posts_v1";
const STORAGE_THEME_KEY = "vesper_theme";
const STORAGE_VISITOR_KEY = "vesper_visitor_id";

function getOrCreateVisitorId(): string {
  try {
    const existing = localStorage.getItem(STORAGE_VISITOR_KEY);
    if (existing) return existing;
    const created =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(STORAGE_VISITOR_KEY, created);
    return created;
  } catch {
    return "ephemeral-visitor";
  }
}

function loadInitialTheme(): "light" | "dark" {
  try {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    if (saved === "dark" || saved === "light") return saved;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ) {
      return "dark";
    }
  } catch {
    // Fallback to light mode
  }
  return "light";
}

function loadInitialWardrobe(): WardrobeItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_WARDROBE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WardrobeItem[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to starter wardrobe
  }
  return STARTER_WARDROBE;
}

function loadInitialSavedOutfits(): SavedOutfit[] {
  try {
    const raw = localStorage.getItem(STORAGE_SAVED_LOOKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedOutfit[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback empty
  }
  return [];
}

function loadInitialFeedPosts(): FeedPost[] {
  try {
    const raw = localStorage.getItem(STORAGE_FEED_POSTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FeedPost[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback starter feed
  }
  return STARTER_FEED_POSTS;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>("wardrobe");
  const [theme, setTheme] = useState<"light" | "dark">(loadInitialTheme);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [isAccountOpen, setIsAccountOpen] = useState(false);

  const [items, setItems] = useState<WardrobeItem[]>(loadInitialWardrobe);
  const [savedOutfits, setSavedOutfits] = useState<SavedOutfit[]>(
    loadInitialSavedOutfits
  );
  const [feedPosts, setFeedPosts] = useState<FeedPost[]>(loadInitialFeedPosts);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [tryOnInitialIds, setTryOnInitialIds] = useState<string[]>([]);
  const visitLoggedRef = useRef(false);

  useEffect(() => {
    if (visitLoggedRef.current) return;
    visitLoggedRef.current = true;
    const visitorId = getOrCreateVisitorId();
    fetch("/api/analytics/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitorId }),
    }).catch(() => {
      // Non-blocking analytics ping
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WARDROBE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [items]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_LOOKS_KEY, JSON.stringify(savedOutfits));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [savedOutfits]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FEED_POSTS_KEY, JSON.stringify(feedPosts));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [feedPosts]);

  function handleAddItems(newItems: WardrobeItem[]) {
    setItems((prev) => [...newItems, ...prev]);
  }

  function handleUpdateItem(updated: WardrobeItem) {
    setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
  }

  function handleDeleteItem(id: string) {
    setItems((prev) => prev.filter((it) => it.id !== id));
  }

  function handleSaveOutfit(look: SavedOutfit) {
    setSavedOutfits((prev) => [look, ...prev]);
  }

  function handleDeleteSavedOutfit(id: string) {
    setSavedOutfits((prev) => prev.filter((o) => o.id !== id));
  }

  function handleCreateFeedPost(
    postInput: Omit<FeedPost, "id" | "likes" | "createdAt">
  ) {
    const newPost: FeedPost = {
      ...postInput,
      authorName: user?.displayName || postInput.authorName || "You",
      authorHandle: user ? `@${user.username}` : postInput.authorHandle || "@mycloset",
      id: `post-${Date.now()}`,
      likes: 1,
      likedByMe: true,
      createdAt: new Date().toISOString(),
    };
    setFeedPosts((prev) => [newPost, ...prev]);

    const visitorId = getOrCreateVisitorId();
    fetch("/api/analytics/post-event", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({
        title: newPost.title,
        occasion: newPost.occasion,
        visitorId,
      }),
    }).catch(() => {
      // Non-blocking analytics ping
    });
  }

  function handlePostSavedOutfitToFeed(look: SavedOutfit) {
    const firstPiece = items.find((i) => look.itemIds.includes(i.id));
    handleCreateFeedPost({
      title: look.title,
      caption: `Saved outfit shared from my Vesper wardrobe.`,
      authorName: user?.displayName || "You",
      authorHandle: user ? `@${user.username}` : "@mycloset",
      occasion: look.occasion || "Everyday",
      weatherNote: look.weatherNote,
      itemIds: look.itemIds,
      coverImageUrl: look.snapshotDataUrl || firstPiece?.imageUrl,
      savedByMe: true,
      isMine: true,
    });
    setActiveTab("feed");
  }

  function handleToggleFeedLike(postId: string) {
    setFeedPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const nextLiked = !p.likedByMe;
        return {
          ...p,
          likedByMe: nextLiked,
          likes: Math.max(0, p.likes + (nextLiked ? 1 : -1)),
        };
      })
    );
  }

  function handleToggleFeedSave(postId: string) {
    setFeedPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, savedByMe: !p.savedByMe } : p))
    );
  }

  function handleDeleteFeedPost(postId: string) {
    setFeedPosts((prev) => prev.filter((p) => p.id !== postId));
  }

  function handleOpenTryOn(itemIds: string[]) {
    setTryOnInitialIds(itemIds);
    setActiveTab("tryon");
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#111110] text-[#171614] dark:text-[#F4F1EA] transition-colors">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        user={user}
        onOpenAccount={() => setIsAccountOpen(true)}
      />

      <main>
        {/* Workspace Utility Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setIsAccountOpen(true)}
            className="text-xs text-[#635E56] dark:text-[#A39D93] hover:text-[#171614] dark:hover:text-[#F4F1EA] transition-colors cursor-pointer text-left inline-flex items-center gap-2"
          >
            {user ? (
              <>
                {user.avatarUrl && (
                  <img
                    src={user.avatarUrl}
                    alt={`${user.username} avatar`}
                    className="w-5 h-5 rounded-full object-cover shrink-0 border border-[#E6E2DA] dark:border-[#2E2B27]"
                  />
                )}
                <span>
                  Signed in as{" "}
                  <span className="font-medium text-[#171614] dark:text-[#F4F1EA]">
                    @{user.username}
                  </span>
                  {user.email ? ` · ${user.email}` : ""}
                </span>
              </>
            ) : (
              "Guest Closet · Sign in to link your email, phone & custom handle"
            )}
          </button>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Color theme"
              className="inline-flex p-1 bg-[#F2EFE9] dark:bg-[#262421] rounded-xl"
            >
              <button
                type="button"
                onClick={() => setTheme("light")}
                aria-label="Switch to light mode"
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  theme === "light"
                    ? "bg-white text-[#171614] shadow-xs"
                    : "text-[#635E56] dark:text-[#A39D93]"
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Light
              </button>
              <button
                type="button"
                onClick={() => setTheme("dark")}
                aria-label="Switch to dark mode"
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  theme === "dark"
                    ? "bg-[#111110] text-[#F4F1EA] shadow-xs"
                    : "text-[#635E56] dark:text-[#A39D93]"
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Dark
              </button>
            </div>

            {user?.isCreator && (
              <button
                type="button"
                onClick={() =>
                  setActiveTab(activeTab === "creator" ? "wardrobe" : "creator")
                }
                className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  activeTab === "creator"
                    ? "bg-[#171614] dark:bg-[#F4F1EA] text-[#FAF9F6] dark:text-[#111110]"
                    : "bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] hover:border-[#171614] dark:hover:border-[#F4F1EA] text-[#171614] dark:text-[#F4F1EA]"
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Creator Analytics
              </button>
            )}

            {activeTab !== "scanner" && (
              <button
                type="button"
                onClick={() => setActiveTab("scanner")}
                className="min-h-[38px] px-3 py-1.5 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] hover:border-[#171614] dark:hover:border-[#F4F1EA] text-[#171614] dark:text-[#F4F1EA] text-xs font-medium rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ScanLine className="w-3.5 h-3.5" />
                Scan Item
              </button>
            )}
          </div>
        </div>

        {activeTab === "creator" && (
          <CreatorDashboardView
            user={user}
            authToken={authToken}
            onOpenSignIn={() => setIsAccountOpen(true)}
            onBackToWardrobe={() => setActiveTab("wardrobe")}
          />
        )}

        {activeTab === "wardrobe" && (
          <WardrobeView
            items={items}
            savedOutfits={savedOutfits}
            onUpdateItem={handleUpdateItem}
            onDeleteItem={handleDeleteItem}
            onDeleteSavedOutfit={handleDeleteSavedOutfit}
            onPostSavedOutfitToFeed={handlePostSavedOutfitToFeed}
            onOpenScanner={() => setActiveTab("scanner")}
            onTryOnItem={handleOpenTryOn}
          />
        )}

        {activeTab === "scanner" && (
          <AiScannerView
            onAddItems={handleAddItems}
            onDone={() => setActiveTab("wardrobe")}
          />
        )}

        {activeTab === "weather" && (
          <WeatherOutfitView
            items={items}
            weather={weather}
            onUpdateWeather={setWeather}
            onSaveOutfit={handleSaveOutfit}
            onPostToFeed={handleCreateFeedPost}
            onTryOnOutfit={handleOpenTryOn}
          />
        )}

        {activeTab === "tryon" && (
          <VirtualTryOnView
            items={items}
            initialSelectedIds={tryOnInitialIds}
            weather={weather}
            currentUser={user}
            onSaveOutfit={handleSaveOutfit}
            onPostToFeed={handleCreateFeedPost}
          />
        )}

        {activeTab === "feed" && (
          <LookbookFeedView
            posts={feedPosts}
            items={items}
            currentUser={user}
            onToggleLike={handleToggleFeedLike}
            onToggleSave={handleToggleFeedSave}
            onCreatePost={handleCreateFeedPost}
            onDeletePost={handleDeleteFeedPost}
            onTryOnLook={handleOpenTryOn}
          />
        )}
      </main>

      <AccountModal
        isOpen={isAccountOpen}
        onClose={() => setIsAccountOpen(false)}
        user={user}
        authToken={authToken}
        theme={theme}
        onChangeTheme={setTheme}
        onAuthSuccess={(nextUser, nextToken) => {
          setUser(nextUser);
          setAuthToken(nextToken);
        }}
        onProfileUpdated={(updatedUser) => setUser(updatedUser)}
        onSignedOut={() => {
          setUser(null);
          setAuthToken(null);
          if (activeTab === "creator") {
            setActiveTab("wardrobe");
          }
        }}
      />
    </div>
  );
}
