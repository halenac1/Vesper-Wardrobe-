import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Download,
  Lock,
  RefreshCw,
  Search,
} from "lucide-react";
import type { CreatorAnalyticsPayload, UserAccount } from "../types/wardrobe";

interface CreatorDashboardViewProps {
  user: UserAccount | null;
  authToken: string | null;
  onOpenSignIn: () => void;
  onBackToWardrobe: () => void;
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function formatShortDate(isoOrDate: string): string {
  const parsed = new Date(
    isoOrDate.length === 10 ? `${isoOrDate}T12:00:00Z` : isoOrDate
  );
  if (Number.isNaN(parsed.getTime())) return isoOrDate;
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function CreatorDashboardView({
  user,
  authToken,
  onOpenSignIn,
  onBackToWardrobe,
}: CreatorDashboardViewProps) {
  const [analytics, setAnalytics] = useState<CreatorAnalyticsPayload | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [trendRange, setTrendRange] = useState<7 | 14>(14);
  const [memberSearch, setMemberSearch] = useState("");
  const [memberFilter, setMemberFilter] = useState<"all" | "posted" | "unposted">(
    "all"
  );

  const isAuthorizedCreator = Boolean(user?.isCreator && authToken);

  const fetchAnalytics = useCallback(async () => {
    if (!authToken || !user?.isCreator) return;
    setIsLoadingData(true);
    setDataError(null);
    try {
      const res = await fetch("/api/creator/analytics", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const payload = (await res.json()) as CreatorAnalyticsPayload & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(payload.error || "Unable to load creator analytics.");
      }
      setAnalytics(payload);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : "Failed to load analytics."
      );
    } finally {
      setIsLoadingData(false);
    }
  }, [authToken, user?.isCreator]);

  useEffect(() => {
    if (isAuthorizedCreator) {
      fetchAnalytics();
    } else {
      setAnalytics(null);
    }
  }, [isAuthorizedCreator, fetchAnalytics]);

  function handleExportCsv() {
    if (!analytics) return;
    const headers = [
      "Username",
      "Display Name",
      "Email Linked",
      "Phone Linked",
      "Posts Created",
      "Posted At Least Once",
      "Joined Date",
    ];
    const rows = analytics.accounts.map((acc) =>
      [
        escapeCsvCell(`@${acc.username}`),
        escapeCsvCell(acc.displayName),
        escapeCsvCell(acc.hasEmail ? "Yes" : "No"),
        escapeCsvCell(acc.hasPhone ? "Yes" : "No"),
        escapeCsvCell(acc.postCount),
        escapeCsvCell(acc.hasPosted ? "Yes" : "No"),
        escapeCsvCell(acc.createdAt),
      ].join(",")
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `vesper-creator-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const visibleTrend = useMemo(() => {
    if (!analytics) return [];
    return analytics.dailyTrend.slice(-trendRange);
  }, [analytics, trendRange]);

  const maxTrendValue = useMemo(() => {
    if (visibleTrend.length === 0) return 1;
    const peak = Math.max(
      ...visibleTrend.map((d) =>
        Math.max(d.uniqueVisitors, d.views, d.signups, d.posts)
      )
    );
    return Math.max(1, peak);
  }, [visibleTrend]);

  const filteredAccounts = useMemo(() => {
    if (!analytics) return [];
    const q = memberSearch.trim().toLowerCase();
    return analytics.accounts.filter((acc) => {
      if (memberFilter === "posted" && !acc.hasPosted) return false;
      if (memberFilter === "unposted" && acc.hasPosted) return false;
      if (!q) return true;
      return (
        acc.username.toLowerCase().includes(q) ||
        acc.displayName.toLowerCase().includes(q)
      );
    });
  }, [analytics, memberSearch, memberFilter]);

  if (!isAuthorizedCreator) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 pb-24 md:pb-14">
        <div className="max-w-md mx-auto bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="w-11 h-11 rounded-2xl bg-[#F2EFE9] dark:bg-[#262421] flex items-center justify-center text-[#171614] dark:text-[#F4F1EA]">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-2">
            <h1 className="font-editorial text-2xl sm:text-3xl text-[#171614] dark:text-[#F4F1EA] text-balance">
              Creator Analytics is private
            </h1>
            <p className="text-sm text-[#635E56] dark:text-[#A39D93]">
              This dashboard is restricted strictly to the site owner account.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {!user && (
              <button
                type="button"
                onClick={onOpenSignIn}
                className="min-h-[44px] px-5 py-2 bg-[#171614] dark:bg-[#F4F1EA] text-[#FAF9F6] dark:text-[#111110] text-sm font-medium rounded-xl hover:opacity-90 cursor-pointer"
              >
                Sign In
              </button>
            )}
            <button
              type="button"
              onClick={onBackToWardrobe}
              className="min-h-[44px] px-4 py-2 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] text-[#171614] dark:text-[#F4F1EA] text-sm font-medium rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Wardrobe
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 pb-24 md:pb-14 space-y-8">
      {/* Header */}
      <header className="border-b border-[#E6E2DA] dark:border-[#2E2B27] pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
            Vesper / Creator Analytics · {user?.email}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#171614] dark:text-[#F4F1EA] tracking-tight text-balance">
            Audience reach, account growth, and lookbook posting activity.
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchAnalytics}
            disabled={isLoadingData}
            className="min-h-[42px] px-3.5 py-2 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] hover:border-[#171614] dark:hover:border-[#F4F1EA] text-[#171614] dark:text-[#F4F1EA] text-xs font-medium rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingData ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!analytics}
            className="min-h-[42px] px-3.5 py-2 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] hover:border-[#171614] dark:hover:border-[#F4F1EA] text-[#171614] dark:text-[#F4F1EA] text-xs font-medium rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Download CSV
          </button>

          <button
            type="button"
            onClick={onBackToWardrobe}
            className="min-h-[42px] px-3.5 py-2 bg-[#171614] dark:bg-[#F4F1EA] text-[#FAF9F6] dark:text-[#111110] text-xs font-medium rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-90 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Wardrobe
          </button>
        </div>
      </header>

      {dataError && (
        <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-2xl p-4 flex items-center justify-between gap-3 text-sm text-red-900 dark:text-red-200">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <p>{dataError}</p>
          </div>
          <button
            type="button"
            onClick={fetchAnalytics}
            className="text-xs font-medium underline cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {isLoadingData && !analytics ? (
        <div className="space-y-6 animate-pulse">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-28 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-2xl"
              />
            ))}
          </div>
          <div className="h-64 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-3xl" />
        </div>
      ) : analytics ? (
        <>
          {/* 4-Column KPI Strip */}
          <section
            aria-label="Key creator metrics"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <div className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-2xl p-5 space-y-1.5">
              <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
                People Who Viewed Site
              </p>
              <p className="font-mono tabular-nums text-3xl font-semibold text-[#171614] dark:text-[#F4F1EA]">
                {analytics.summary.uniqueVisitors.toLocaleString()}
              </p>
              <p className="text-xs text-[#635E56] dark:text-[#A39D93] font-mono tabular-nums">
                {analytics.summary.totalViews.toLocaleString()} total page views
              </p>
            </div>

            <div className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-2xl p-5 space-y-1.5">
              <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
                Accounts Created
              </p>
              <p className="font-mono tabular-nums text-3xl font-semibold text-[#171614] dark:text-[#F4F1EA]">
                {analytics.summary.totalAccounts.toLocaleString()}
              </p>
              <p className="text-xs text-[#635E56] dark:text-[#A39D93] font-mono tabular-nums">
                {analytics.summary.signupRatePct}% visitor signup rate
              </p>
            </div>

            <div className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-2xl p-5 space-y-1.5">
              <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
                People Who Posted (1+ Times)
              </p>
              <p className="font-mono tabular-nums text-3xl font-semibold text-[#171614] dark:text-[#F4F1EA]">
                {analytics.summary.uniquePostersCount.toLocaleString()}
              </p>
              <p className="text-xs text-[#635E56] dark:text-[#A39D93] font-mono tabular-nums">
                {analytics.summary.accountsWhoPostedCount} accounts ·{" "}
                {analytics.summary.accountPostingRatePct}% posted
              </p>
            </div>

            <div className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-2xl p-5 space-y-1.5">
              <p className="text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
                Total Lookbook Posts
              </p>
              <p className="font-mono tabular-nums text-3xl font-semibold text-[#171614] dark:text-[#F4F1EA]">
                {analytics.summary.totalPosts.toLocaleString()}
              </p>
              <p className="text-xs text-[#635E56] dark:text-[#A39D93]">
                Feed, Try-On & Weather shares
              </p>
            </div>
          </section>

          {/* Daily Activity Chart */}
          <section className="bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-editorial text-xl text-[#171614] dark:text-[#F4F1EA]">
                  Daily Traffic & Engagement
                </h2>
                <p className="text-xs text-[#635E56] dark:text-[#A39D93] mt-0.5">
                  Site views, unique visitors, signups, and posts over the last{" "}
                  {trendRange} days
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-4 text-xs text-[#635E56] dark:text-[#A39D93]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#171614] dark:bg-[#F4F1EA]" />
                    Views
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#1D4ED8] dark:bg-[#60A5FA]" />
                    Unique Visitors
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#16A34A] dark:bg-[#4ADE80]" />
                    Signups
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#D97706] dark:bg-[#FBBF24]" />
                    Posts
                  </span>
                </div>

                <div className="inline-flex p-1 bg-[#F2EFE9] dark:bg-[#262421] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setTrendRange(7)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                      trendRange === 7
                        ? "bg-white dark:bg-[#111110] text-[#171614] dark:text-[#F4F1EA] shadow-xs"
                        : "text-[#635E56] dark:text-[#A39D93]"
                    }`}
                  >
                    7 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrendRange(14)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                      trendRange === 14
                        ? "bg-white dark:bg-[#111110] text-[#171614] dark:text-[#F4F1EA] shadow-xs"
                        : "text-[#635E56] dark:text-[#A39D93]"
                    }`}
                  >
                    14 Days
                  </button>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto pb-1">
              <div
                className="min-w-[560px] grid gap-2 items-end h-44 pt-4 border-b border-[#F2EFE9] dark:border-[#2E2B27]"
                style={{
                  gridTemplateColumns: `repeat(${visibleTrend.length}, minmax(0, 1fr))`,
                }}
              >
                {visibleTrend.map((day) => {
                  const viewsH = Math.max(
                    day.views > 0 ? 6 : 0,
                    Math.round((day.views / maxTrendValue) * 100)
                  );
                  const visitorsH = Math.max(
                    day.uniqueVisitors > 0 ? 6 : 0,
                    Math.round((day.uniqueVisitors / maxTrendValue) * 100)
                  );
                  const signupsH = Math.max(
                    day.signups > 0 ? 6 : 0,
                    Math.round((day.signups / maxTrendValue) * 100)
                  );
                  const postsH = Math.max(
                    day.posts > 0 ? 6 : 0,
                    Math.round((day.posts / maxTrendValue) * 100)
                  );
                  return (
                    <div
                      key={day.date}
                      title={`${day.date}: ${day.views} views, ${day.uniqueVisitors} visitors, ${day.signups} signups, ${day.posts} posts`}
                      className="h-full flex flex-col justify-end items-center gap-1.5"
                    >
                      <div className="w-full h-32 flex items-end justify-center gap-0.5 px-0.5">
                        <div
                          className="w-1.5 bg-[#171614] dark:bg-[#F4F1EA] rounded-t-xs transition-all"
                          style={{ height: `${viewsH}%` }}
                        />
                        <div
                          className="w-1.5 bg-[#1D4ED8] dark:bg-[#60A5FA] rounded-t-xs transition-all"
                          style={{ height: `${visitorsH}%` }}
                        />
                        <div
                          className="w-1.5 bg-[#16A34A] dark:bg-[#4ADE80] rounded-t-xs transition-all"
                          style={{ height: `${signupsH}%` }}
                        />
                        <div
                          className="w-1.5 bg-[#D97706] dark:bg-[#FBBF24] rounded-t-xs transition-all"
                          style={{ height: `${postsH}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono tabular-nums text-[#635E56] dark:text-[#A39D93] whitespace-nowrap">
                        {formatShortDate(day.date)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Bottom Split: Member Directory + Recent Post Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Accounts Directory */}
            <section className="lg:col-span-8 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-3xl overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-[#E6E2DA] dark:border-[#2E2B27] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-editorial text-xl text-[#171614] dark:text-[#F4F1EA]">
                    Registered Accounts
                  </h2>
                  <p className="text-xs text-[#635E56] dark:text-[#A39D93] font-mono tabular-nums mt-0.5">
                    {analytics.summary.accountsWhoPostedCount} of{" "}
                    {analytics.summary.totalAccounts} accounts have posted at least once
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#7A746B] dark:text-[#8A847A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="Filter username..."
                      aria-label="Filter member accounts"
                      className="min-h-[38px] pl-8 pr-3 py-1.5 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-xs text-[#171614] dark:text-[#F4F1EA]"
                    />
                  </div>

                  <div className="inline-flex p-1 bg-[#F2EFE9] dark:bg-[#262421] rounded-xl">
                    {(
                      [
                        { id: "all", label: "All" },
                        { id: "posted", label: "Posted 1+" },
                        { id: "unposted", label: "Not Posted" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMemberFilter(opt.id)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                          memberFilter === opt.id
                            ? "bg-white dark:bg-[#111110] text-[#171614] dark:text-[#F4F1EA] shadow-xs"
                            : "text-[#635E56] dark:text-[#A39D93]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {filteredAccounts.length === 0 ? (
                <div className="p-8 text-center space-y-1.5">
                  <p className="text-sm font-medium text-[#171614] dark:text-[#F4F1EA]">
                    {analytics.accounts.length === 0
                      ? "No member accounts created yet"
                      : "No accounts match this filter"}
                  </p>
                  <p className="text-xs text-[#635E56] dark:text-[#A39D93]">
                    {analytics.accounts.length === 0
                      ? "Accounts created via Sign In will appear here with signup dates and posting activity."
                      : "Try clearing the search query or switching the posting filter."}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E6E2DA] dark:border-[#2E2B27] text-xs font-medium text-[#635E56] dark:text-[#A39D93]">
                        <th className="py-3 px-5">Member</th>
                        <th className="py-3 px-4">Contact Linked</th>
                        <th className="py-3 px-4">Joined</th>
                        <th className="py-3 px-4 text-right">Posts</th>
                        <th className="py-3 px-5 text-right">Activity</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2EFE9] dark:divide-[#2E2B27] text-sm">
                      {filteredAccounts.map((acc) => {
                        const contactLabel =
                          acc.hasEmail && acc.hasPhone
                            ? "Email · Phone"
                            : acc.hasEmail
                              ? "Email"
                              : acc.hasPhone
                                ? "Phone"
                                : "None";
                        return (
                          <tr
                            key={acc.id}
                            className="hover:bg-[#FAF9F6] dark:hover:bg-[#22201D] transition-colors"
                          >
                            <td className="py-3 px-5">
                              <p className="font-medium text-[#171614] dark:text-[#F4F1EA]">
                                {acc.displayName}
                              </p>
                              <p className="text-xs text-[#635E56] dark:text-[#A39D93] font-mono">
                                @{acc.username}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-xs text-[#635E56] dark:text-[#A39D93]">
                              {contactLabel}
                            </td>
                            <td className="py-3 px-4 text-xs text-[#635E56] dark:text-[#A39D93] font-mono tabular-nums whitespace-nowrap">
                              {formatShortDate(acc.createdAt)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-[#171614] dark:text-[#F4F1EA]">
                              {acc.postCount}
                            </td>
                            <td className="py-3 px-5 text-right text-xs whitespace-nowrap">
                              <span
                                className={
                                  acc.hasPosted
                                    ? "font-medium text-[#16A34A] dark:text-[#4ADE80]"
                                    : "text-[#635E56] dark:text-[#A39D93]"
                                }
                              >
                                {acc.hasPosted ? "Posted" : "No posts yet"}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Recent Post Activity */}
            <section className="lg:col-span-4 bg-white dark:bg-[#1B1A18] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-3xl overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-[#E6E2DA] dark:border-[#2E2B27]">
                <h2 className="font-editorial text-xl text-[#171614] dark:text-[#F4F1EA]">
                  Recent Lookbook Posts
                </h2>
                <p className="text-xs text-[#635E56] dark:text-[#A39D93] mt-0.5">
                  Latest outfits published across the site
                </p>
              </div>

              {analytics.recentPosts.length === 0 ? (
                <div className="p-8 text-center space-y-1.5">
                  <p className="text-sm font-medium text-[#171614] dark:text-[#F4F1EA]">
                    No posts logged yet
                  </p>
                  <p className="text-xs text-[#635E56] dark:text-[#A39D93]">
                    When visitors or members publish outfits to the Lookbook Feed, they appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#F2EFE9] dark:divide-[#2E2B27] max-h-[420px] overflow-y-auto">
                  {analytics.recentPosts.map((evt) => (
                    <div key={evt.id} className="p-4 space-y-1">
                      <p className="text-sm font-medium text-[#171614] dark:text-[#F4F1EA] truncate">
                        {evt.title}
                      </p>
                      <p className="text-xs text-[#635E56] dark:text-[#A39D93] font-mono tabular-nums">
                        {evt.authorHandle} · {evt.occasion} ·{" "}
                        {formatDateTime(evt.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
