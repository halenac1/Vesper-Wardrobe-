import React from "react";
import { Shirt, ScanLine, CloudSun, UserCheck, LayoutGrid } from "lucide-react";
import type { UserAccount } from "../types/wardrobe";

export type AppTab = "wardrobe" | "scanner" | "weather" | "tryon" | "feed" | "creator";

interface TopNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  user: UserAccount | null;
  onOpenAccount: () => void;
}

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "wardrobe", label: "Wardrobe", mobileLabel: "Closet", icon: Shirt },
  { id: "scanner", label: "AI Scanner", mobileLabel: "Scan AI", icon: ScanLine },
  { id: "weather", label: "Weather Looks", mobileLabel: "Weather", icon: CloudSun },
  { id: "tryon", label: "Try-On Studio", mobileLabel: "Try-On", icon: UserCheck },
  { id: "feed", label: "Lookbook Feed", mobileLabel: "Feed", icon: LayoutGrid },
];

export function TopNav({
  activeTab,
  onSelectTab,
  user,
  onOpenAccount,
}: TopNavProps) {
  return (
    <>
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/92 dark:bg-[#111110]/92 backdrop-blur-md border-b border-[#E6E2DA] dark:border-[#2E2B27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-13 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab("wardrobe")}
            className="font-editorial text-xl md:text-2xl font-medium tracking-tight text-[#171614] dark:text-[#F4F1EA] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171614] dark:focus-visible:ring-[#F4F1EA] rounded-sm"
          >
            Vesper
          </button>

          {/* Zone 2: 5 concise single-line text links (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171614] dark:focus-visible:ring-[#F4F1EA] rounded-sm ${
                    isActive
                      ? "text-[#171614] dark:text-[#F4F1EA]"
                      : "text-[#635E56] dark:text-[#A39D93] hover:text-[#171614] dark:hover:text-[#F4F1EA]"
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-[#171614] dark:bg-[#F4F1EA]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action (Sign In / Account) */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenAccount}
              className={`min-h-[40px] max-w-[180px] ${
                user?.avatarUrl ? "pl-1.5 pr-4" : "px-4"
              } py-1.5 bg-[#171614] dark:bg-[#F4F1EA] text-[#FAF9F6] dark:text-[#111110] text-sm font-medium rounded-xl hover:opacity-90 active:scale-[0.98] transition-all inline-flex items-center gap-2 whitespace-nowrap truncate shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171614] dark:focus-visible:ring-[#F4F1EA] focus-visible:ring-offset-2`}
            >
              {user?.avatarUrl && (
                <img
                  src={user.avatarUrl}
                  alt={`${user.username} avatar`}
                  className="w-6 h-6 rounded-full object-cover shrink-0 ring-1 ring-white/25 dark:ring-black/15"
                />
              )}
              <span className="truncate">{user ? `@${user.username}` : "Sign In"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FAF9F6]/95 dark:bg-[#111110]/95 backdrop-blur-md border-t border-[#E6E2DA] dark:border-[#2E2B27] pb-safe"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  isActive
                    ? "text-[#171614] dark:text-[#F4F1EA]"
                    : "text-[#7A746B] dark:text-[#8A847A]"
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? "stroke-[2.2]" : "stroke-[1.7]"}`} />
                <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
