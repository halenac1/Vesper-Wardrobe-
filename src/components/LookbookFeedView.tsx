import React, { useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Heart,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
  Upload,
  Check,
} from "lucide-react";
import type { FeedPost, UserAccount, WardrobeItem } from "../types/wardrobe";
import { fileToOptimizedDataUrl } from "../utils/imageCrop";

interface LookbookFeedViewProps {
  posts: FeedPost[];
  items: WardrobeItem[];
  currentUser?: UserAccount | null;
  onToggleLike: (postId: string) => void;
  onToggleSave: (postId: string) => void;
  onCreatePost: (post: Omit<FeedPost, "id" | "likes" | "createdAt">) => void;
  onDeletePost: (postId: string) => void;
  onTryOnLook: (itemIds: string[]) => void;
}

const FEED_FILTERS = [
  "All",
  "Saved",
  "My Posts",
  "Everyday",
  "Work & Studio",
  "Evening Out",
  "Weekend Walk",
  "Travel",
] as const;

const POST_OCCASIONS = [
  "Everyday",
  "Work & Studio",
  "Evening Out",
  "Weekend Walk",
  "Travel",
];

export function LookbookFeedView({
  posts,
  items,
  currentUser,
  onToggleLike,
  onToggleSave,
  onCreatePost,
  onDeletePost,
  onTryOnLook,
}: LookbookFeedViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeFilter, setActiveFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [inspectPost, setInspectPost] = useState<FeedPost | null>(null);
  const [isComposing, setIsComposing] = useState(false);

  // Composer state
  const [draftTitle, setDraftTitle] = useState("");
  const [draftCaption, setDraftCaption] = useState("");
  const [draftOccasion, setDraftOccasion] = useState("Everyday");
  const [draftWeather, setDraftWeather] = useState("");
  const [draftCoverUrl, setDraftCoverUrl] = useState("");
  const [draftItemIds, setDraftItemIds] = useState<string[]>([]);

  const itemMap = useMemo(() => {
    const map = new Map<string, WardrobeItem>();
    for (const item of items) map.set(item.id, item);
    return map;
  }, [items]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (activeFilter === "Saved" && !post.savedByMe) return false;
      if (activeFilter === "My Posts" && !post.isMine) return false;
      if (
        activeFilter !== "All" &&
        activeFilter !== "Saved" &&
        activeFilter !== "My Posts" &&
        post.occasion !== activeFilter
      ) {
        return false;
      }
      if (!q) return true;

      const taggedItems = post.itemIds
        .map((id) => itemMap.get(id))
        .filter((it): it is WardrobeItem => Boolean(it));

      return (
        post.title.toLowerCase().includes(q) ||
        post.caption.toLowerCase().includes(q) ||
        post.authorName.toLowerCase().includes(q) ||
        post.occasion.toLowerCase().includes(q) ||
        taggedItems.some(
          (it) =>
            it.name.toLowerCase().includes(q) ||
            (it.source || "").toLowerCase().includes(q)
        )
      );
    });
  }, [posts, activeFilter, searchQuery, itemMap]);

  async function handleUploadCover(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl } = await fileToOptimizedDataUrl(file, 1080, 0.88);
      setDraftCoverUrl(dataUrl);
    } catch {
      // Ignore invalid image silently
    }
    e.target.value = "";
  }

  function toggleDraftItem(id: string) {
    setDraftItemIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!draftTitle.trim() && draftItemIds.length === 0 && !draftCoverUrl) return;

    const firstTagged = draftItemIds
      .map((id) => itemMap.get(id))
      .find((it) => Boolean(it));

    onCreatePost({
      title: draftTitle.trim() || "Untitled Outfit Look",
      caption:
        draftCaption.trim() ||
        "Styled from my Vesper wardrobe.",
      authorName: currentUser?.displayName || "You",
      authorHandle: currentUser ? `@${currentUser.username}` : "@mycloset",
      authorAvatarUrl: currentUser?.avatarUrl || undefined,
      occasion: draftOccasion,
      weatherNote: draftWeather.trim() || undefined,
      itemIds: draftItemIds,
      coverImageUrl: draftCoverUrl || firstTagged?.imageUrl,
      likedByMe: false,
      savedByMe: true,
      isMine: true,
    });

    setDraftTitle("");
    setDraftCaption("");
    setDraftWeather("");
    setDraftCoverUrl("");
    setDraftItemIds([]);
    setIsComposing(false);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 pb-24 md:pb-14 space-y-8">
      <header className="border-b border-[#E6E2DA] dark:border-[#2E2B27] pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
            Outfit Discovery & Saved Boards
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#171614] dark:text-[#F4F1EA] tracking-tight text-balance">
            Pin, save, and share styled looks with every piece tagged by origin.
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setIsComposing(true)}
          className="min-h-[44px] px-5 py-2.5 bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-sm font-medium rounded-xl inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Post Outfit
        </button>
      </header>

      {/* Search & Masonry Filter Tabs */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative w-full md:max-w-sm">
            <Search className="w-4 h-4 text-[#7A746B] dark:text-[#8A847A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search looks, pieces, or stores..."
              aria-label="Search lookbook feed"
              className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA] placeholder:text-[#7A746B] dark:placeholder:text-[#8A847A] focus:outline-none focus:border-[#171614] dark:focus:border-[#F4F1EA]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {FEED_FILTERS.map((filter) => {
              const active = activeFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setActiveFilter(filter)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? "bg-[#171614] dark:bg-[#F4F1EA] text-[#FAF9F6] dark:text-[#111110]"
                      : "bg-[#F2EFE9] dark:bg-[#262421] text-[#635E56] dark:text-[#A39D93] hover:text-[#171614] dark:hover:text-[#F4F1EA]"
                  }`}
                >
                  {filter}
                </button>
              );
            })}
          </div>
        </div>

        {/* Pinterest-Style Masonry Grid */}
        {filteredPosts.length === 0 ? (
          <div className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-3xl p-10 text-center space-y-3">
            <p className="font-editorial text-2xl text-[#171614] dark:text-[#F4F1EA]">
              No outfit posts match this filter
            </p>
            <p className="text-sm text-[#635E56] dark:text-[#A39D93] max-w-md mx-auto">
              Post a look from your wardrobe, Try-On Studio, or Weather Looks to build your board.
            </p>
            <button
              type="button"
              onClick={() => setIsComposing(true)}
              className="min-h-[44px] px-5 py-2 bg-[#171614] dark:bg-[#F4F1EA] text-[#FAF9F6] dark:text-[#111110] text-sm font-medium rounded-xl cursor-pointer"
            >
              Create First Post
            </button>
          </div>
        ) : (
          <div className="columns-1 sm:columns-2 lg:columns-3 gap-5 space-y-5">
            {filteredPosts.map((post) => {
              const taggedItems = post.itemIds
                .map((id) => itemMap.get(id))
                .filter((it): it is WardrobeItem => Boolean(it));
              const heroSrc = post.coverImageUrl || taggedItems[0]?.imageUrl;

              return (
                <article
                  key={post.id}
                  onClick={() => setInspectPost(post)}
                  className="break-inside-avoid bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-3xl overflow-hidden cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  {/* Visual Media Frame */}
                  {heroSrc ? (
                    <div className="relative bg-[#FAF9F6] overflow-hidden">
                      <img
                        src={heroSrc}
                        alt={post.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-auto max-h-[460px] object-cover object-top"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleSave(post.id);
                        }}
                        aria-label={post.savedByMe ? "Unsave look" : "Save look"}
                        className={`absolute top-3 right-3 min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          post.savedByMe
                            ? "bg-[#171614] text-[#FAF9F6]"
                            : "bg-white/92 backdrop-blur-sm text-[#171614] border border-[#E6E2DA] hover:bg-white"
                        }`}
                      >
                        <Bookmark
                          className={`w-3.5 h-3.5 ${post.savedByMe ? "fill-current" : ""}`}
                        />
                        {post.savedByMe ? "Saved" : "Save"}
                      </button>
                    </div>
                  ) : taggedItems.length > 0 ? (
                    <div className="grid grid-cols-2 gap-1 bg-[#FAF9F6] dark:bg-[#262421] p-1">
                      {taggedItems.slice(0, 4).map((piece) => (
                        <div
                          key={piece.id}
                          className="aspect-[3/4] overflow-hidden rounded-xl bg-white"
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
                  ) : null}

                  {/* Pin Body */}
                  <div className="p-4 sm:p-5 space-y-3">
                    <div>
                      <p className="text-xs text-[#635E56] dark:text-[#A39D93]">
                        {post.occasion}
                        {post.weatherNote ? ` · ${post.weatherNote}` : ""}
                      </p>
                      <h2 className="font-editorial text-xl text-[#171614] dark:text-[#F4F1EA] leading-snug mt-1">
                        {post.title}
                      </h2>
                      <p className="text-sm text-[#635E56] dark:text-[#A39D93] mt-1.5 line-clamp-2">
                        {post.caption}
                      </p>
                    </div>

                    {/* Tagged Piece Strip with Origins */}
                    {taggedItems.length > 0 && (
                      <div className="flex items-center gap-2 pt-1 overflow-x-auto no-scrollbar">
                        {taggedItems.slice(0, 4).map((piece) => (
                          <div
                            key={piece.id}
                            className="w-11 h-14 shrink-0 rounded-lg overflow-hidden bg-[#FAF9F6] border border-[#E6E2DA] dark:border-[#2E2B27]"
                            title={`${piece.name}${piece.source ? ` (${piece.source})` : ""}`}
                          >
                            <img
                              src={piece.imageUrl}
                              alt={piece.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ))}
                        {taggedItems.length > 4 && (
                          <span className="text-xs font-mono text-[#635E56] dark:text-[#A39D93] px-1.5">
                            +{taggedItems.length - 4}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Author & Engagement Footer */}
                    <div className="flex items-center justify-between pt-3 border-t border-[#F2EFE9] dark:border-[#2E2B27] text-xs gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[#635E56] dark:text-[#A39D93] min-w-0 truncate">
                        {post.authorAvatarUrl && (
                          <img
                            src={post.authorAvatarUrl}
                            alt={`${post.authorName} avatar`}
                            className="w-5 h-5 rounded-full object-cover shrink-0 border border-[#E6E2DA] dark:border-[#2E2B27]"
                          />
                        )}
                        <span className="truncate">
                          {post.authorName} · {post.authorHandle}
                        </span>
                      </span>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleLike(post.id);
                          }}
                          className={`min-h-[36px] px-2.5 py-1 rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            post.likedByMe
                              ? "text-[#171614] dark:text-[#F4F1EA] font-medium bg-[#F2EFE9] dark:bg-[#262421]"
                              : "text-[#635E56] dark:text-[#A39D93] hover:text-[#171614] dark:hover:text-[#F4F1EA]"
                          }`}
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              post.likedByMe
                                ? "fill-[#171614] dark:fill-[#F4F1EA] text-[#171614] dark:text-[#F4F1EA]"
                                : ""
                            }`}
                          />
                          <span className="font-mono tabular-nums">{post.likes}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Pin Detail Modal (with Tagged Items & Where Each Piece Is From) */}
      {inspectPost && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={inspectPost.title}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-6"
          onClick={() => setInspectPost(null)}
        >
          <div
            className="bg-white dark:bg-[#1B1A18] w-full md:max-w-4xl rounded-t-3xl md:rounded-3xl border border-[#E6E2DA] dark:border-[#2E2B27] overflow-hidden max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="md:hidden w-10 h-1.5 bg-[#D6D0C4] dark:bg-[#3A3631] rounded-full mx-auto mt-3" />

            <div className="px-5 sm:px-6 py-4 border-b border-[#E6E2DA] dark:border-[#2E2B27] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-[#635E56] dark:text-[#A39D93] inline-flex items-center gap-1.5 truncate max-w-full">
                  {inspectPost.authorAvatarUrl && (
                    <img
                      src={inspectPost.authorAvatarUrl}
                      alt={`${inspectPost.authorName} avatar`}
                      className="w-4 h-4 rounded-full object-cover shrink-0"
                    />
                  )}
                  <span className="truncate">
                    {inspectPost.authorName} · {inspectPost.occasion}
                    {inspectPost.weatherNote ? ` · ${inspectPost.weatherNote}` : ""}
                  </span>
                </p>
                <h2 className="font-editorial text-xl sm:text-2xl text-[#171614] dark:text-[#F4F1EA] truncate">
                  {inspectPost.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectPost(null)}
                aria-label="Close pin detail"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#F2EFE9] dark:hover:bg-[#262421] text-[#171614] dark:text-[#F4F1EA] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-5">
                {inspectPost.coverImageUrl ? (
                  <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-[#FAF9F6] border border-[#E6E2DA] dark:border-[#2E2B27]">
                    <img
                      src={inspectPost.coverImageUrl}
                      alt={inspectPost.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="aspect-[3/4] rounded-2xl bg-[#FAF9F6] dark:bg-[#262421] border border-[#E6E2DA] dark:border-[#2E2B27] p-3 grid grid-cols-2 gap-2">
                    {inspectPost.itemIds
                      .map((id) => itemMap.get(id))
                      .filter((it): it is WardrobeItem => Boolean(it))
                      .slice(0, 4)
                      .map((piece) => (
                        <img
                          key={piece.id}
                          src={piece.imageUrl}
                          alt={piece.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover rounded-xl"
                        />
                      ))}
                  </div>
                )}
              </div>

              <div className="md:col-span-7 space-y-5">
                <p className="text-sm sm:text-base text-[#171614] dark:text-[#F4F1EA] leading-relaxed">
                  {inspectPost.caption}
                </p>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
                    Pieces in This Look
                  </h3>
                  {inspectPost.itemIds.length === 0 ? (
                    <p className="text-sm text-[#635E56] dark:text-[#A39D93]">
                      No closet items tagged on this post.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#F2EFE9] dark:divide-[#2E2B27] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-2xl overflow-hidden">
                      {inspectPost.itemIds
                        .map((id) => itemMap.get(id))
                        .filter((it): it is WardrobeItem => Boolean(it))
                        .map((piece) => (
                          <div
                            key={piece.id}
                            className="p-3 flex items-center gap-3 bg-white dark:bg-[#1B1A18]"
                          >
                            <div className="w-12 h-14 shrink-0 rounded-lg overflow-hidden bg-[#FAF9F6] border border-[#E6E2DA] dark:border-[#2E2B27]">
                              <img
                                src={piece.imageUrl}
                                alt={piece.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-[#171614] dark:text-[#F4F1EA] truncate">
                                {piece.name}
                              </p>
                              <p className="text-xs text-[#635E56] dark:text-[#A39D93] truncate">
                                {piece.category} · {piece.primaryColor}
                                {piece.source ? ` · From ${piece.source}` : ""}
                              </p>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="px-5 sm:px-6 py-4 border-t border-[#E6E2DA] dark:border-[#2E2B27] bg-[#FAF9F6] dark:bg-[#111110] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onToggleSave(inspectPost.id);
                    setInspectPost((prev) =>
                      prev ? { ...prev, savedByMe: !prev.savedByMe } : null
                    );
                  }}
                  className="min-h-[44px] px-4 py-2 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] hover:border-[#171614] dark:hover:border-[#F4F1EA] text-[#171614] dark:text-[#F4F1EA] text-sm font-medium rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Bookmark
                    className={`w-4 h-4 ${inspectPost.savedByMe ? "fill-current" : ""}`}
                  />
                  {inspectPost.savedByMe ? "Saved" : "Save Pin"}
                </button>
                {inspectPost.isMine && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeletePost(inspectPost.id);
                      setInspectPost(null);
                    }}
                    className="min-h-[44px] px-3.5 py-2 text-sm font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </button>
                )}
              </div>

              {inspectPost.itemIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onTryOnLook(inspectPost.itemIds);
                    setInspectPost(null);
                  }}
                  className="min-h-[44px] px-5 py-2 bg-[#171614] dark:bg-[#F4F1EA] hover:opacity-90 text-[#FAF9F6] dark:text-[#111110] text-sm font-medium rounded-xl inline-flex items-center gap-2 cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" />
                  Try On This Look
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create New Lookbook Post Modal */}
      {isComposing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Post Outfit to Lookbook"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-6"
          onClick={() => setIsComposing(false)}
        >
          <form
            onSubmit={handlePublish}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#1B1A18] w-full md:max-w-2xl rounded-t-3xl md:rounded-3xl border border-[#E6E2DA] dark:border-[#2E2B27] overflow-hidden max-h-[92vh] flex flex-col"
          >
            <div className="md:hidden w-10 h-1.5 bg-[#D6D0C4] dark:bg-[#3A3631] rounded-full mx-auto mt-3" />

            <div className="px-5 sm:px-6 py-4 border-b border-[#E6E2DA] dark:border-[#2E2B27] flex items-center justify-between">
              <h2 className="font-editorial text-xl text-[#171614] dark:text-[#F4F1EA]">
                Post Outfit to Feed
              </h2>
              <button
                type="button"
                onClick={() => setIsComposing(false)}
                aria-label="Close composer"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#F2EFE9] dark:hover:bg-[#262421] text-[#171614] dark:text-[#F4F1EA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                    Look Title
                  </label>
                  <input
                    type="text"
                    required
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="e.g. Rainy Morning Trench Edit"
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                    Occasion
                  </label>
                  <select
                    value={draftOccasion}
                    onChange={(e) => setDraftOccasion(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                  >
                    {POST_OCCASIONS.map((occ) => (
                      <option key={occ} value={occ}>
                        {occ}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                  Styling Notes
                </label>
                <textarea
                  rows={2}
                  value={draftCaption}
                  onChange={(e) => setDraftCaption(e.target.value)}
                  placeholder="Share why this combination works..."
                  className="w-full px-3 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                    Weather Note (optional)
                  </label>
                  <input
                    type="text"
                    value={draftWeather}
                    onChange={(e) => setDraftWeather(e.target.value)}
                    placeholder="e.g. 52°F · Crisp & Sunny"
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                  />
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full min-h-[42px] px-4 py-2 bg-[#F2EFE9] dark:bg-[#262421] hover:bg-[#E6E2DA] dark:hover:bg-[#322F2B] text-[#171614] dark:text-[#F4F1EA] text-sm font-medium rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    {draftCoverUrl ? "Replace Cover Photo" : "Add Outfit Photo (Optional)"}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadCover}
                    className="hidden"
                  />
                </div>
              </div>

              {draftCoverUrl && (
                <div className="relative w-32 aspect-[3/4] rounded-xl overflow-hidden bg-[#FAF9F6] border border-[#E6E2DA] dark:border-[#2E2B27]">
                  <img
                    src={draftCoverUrl}
                    alt="Draft outfit cover"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setDraftCoverUrl("")}
                    aria-label="Remove cover photo"
                    className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-white/90 text-[#171614] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
                  Tag Pieces From Your Closet ({draftItemIds.length} selected)
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-56 overflow-y-auto pr-1">
                  {items.map((item) => {
                    const selected = draftItemIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleDraftItem(item.id)}
                        className={`text-left rounded-xl border overflow-hidden cursor-pointer ${
                          selected
                            ? "border-[#1D4ED8] dark:border-[#60A5FA] ring-1 ring-[#1D4ED8] dark:ring-[#60A5FA]"
                            : "border-[#E6E2DA] dark:border-[#2E2B27]"
                        }`}
                      >
                        <div className="relative aspect-[3/4] bg-[#FAF9F6]">
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          {selected && (
                            <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6] text-white flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <div className="p-1.5 bg-white dark:bg-[#1B1A18]">
                          <p className="text-[11px] font-medium text-[#171614] dark:text-[#F4F1EA] truncate">
                            {item.name}
                          </p>
                          {item.source && (
                            <p className="text-[10px] text-[#635E56] dark:text-[#A39D93] truncate">
                              {item.source}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-5 sm:px-6 py-4 border-t border-[#E6E2DA] dark:border-[#2E2B27] bg-[#FAF9F6] dark:bg-[#111110] flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsComposing(false)}
                className="min-h-[44px] px-4 py-2 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] text-[#171614] dark:text-[#F4F1EA] text-sm font-medium rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-sm font-medium rounded-xl cursor-pointer"
              >
                Publish to Feed
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
