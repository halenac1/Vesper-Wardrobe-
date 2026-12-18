export type WardrobeCategory =
  | "Tops"
  | "Bottoms"
  | "Outerwear"
  | "Dresses & Suits"
  | "Footwear"
  | "Bags"
  | "Accessories";

export const WARDROBE_CATEGORIES: WardrobeCategory[] = [
  "Tops",
  "Bottoms",
  "Outerwear",
  "Dresses & Suits",
  "Footwear",
  "Bags",
  "Accessories",
];

export type WeatherTier =
  | "All-Season"
  | "Warm"
  | "Mild"
  | "Cool"
  | "Cold"
  | "Rain-Ready";

export type FormalityLevel =
  | "Casual"
  | "Smart Casual"
  | "Formal"
  | "Athletic";

export interface BoundingBox {
  x: number; // 0 to 100 percentage from left
  y: number; // 0 to 100 percentage from top
  width: number; // 0 to 100 percentage
  height: number; // 0 to 100 percentage
}

export interface WardrobeItem {
  id: string;
  name: string;
  category: WardrobeCategory;
  subcategory: string;
  primaryColor: string;
  colorHex: string;
  material: string;
  pattern: string;
  source?: string; // Where the item is from (brand, store, thrift, etc.)
  weatherTier: WeatherTier;
  minTempF: number;
  maxTempF: number;
  formality: FormalityLevel;
  stylingNotes: string;
  imageUrl: string;
  createdAt: string;
  favorite?: boolean;
}

export interface DetectedGarment extends Omit<WardrobeItem, "id" | "createdAt" | "imageUrl"> {
  tempId: string;
  confidence: number;
  boundingBox?: BoundingBox;
  croppedImageUrl: string;
  selected: boolean;
}

export interface WeatherSnapshot {
  locationName: string;
  latitude: number;
  longitude: number;
  temperatureF: number;
  temperatureC: number;
  feelsLikeF: number;
  feelsLikeC: number;
  highF: number;
  lowF: number;
  highC: number;
  lowC: number;
  conditionCode: number;
  conditionLabel: string;
  precipitationChance: number;
  windMph: number;
  humidity: number;
  uvIndex: number;
  isDay: boolean;
  fetchedAt: string;
}

export interface OutfitSuggestion {
  id: string;
  outfitTitle: string;
  itemIds: string[];
  weatherRationale: string;
  layeringTip: string;
  occasionFit: string;
}

export interface SavedOutfit {
  id: string;
  title: string;
  itemIds: string[];
  occasion: string;
  weatherNote?: string;
  snapshotDataUrl?: string;
  createdAt: string;
}

export interface FeedPost {
  id: string;
  title: string;
  caption: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string;
  occasion: string;
  weatherNote?: string;
  itemIds: string[];
  coverImageUrl?: string;
  likes: number;
  likedByMe?: boolean;
  savedByMe?: boolean;
  isMine?: boolean;
  createdAt: string;
}

export interface TryOnLayerTransform {
  x: number; // percentage offset from center (-50 to 50)
  y: number; // percentage offset from top (0 to 100)
  scale: number; // 0.35 to 1.6
  rotation: number; // degrees (-25 to 25)
  opacity: number; // 0.4 to 1
  blendMultiply: boolean;
  zIndex: number;
}

export interface TryOnAnalysis {
  overallImpression: string;
  colorHarmony: string;
  proportionNotes: string;
  weatherReadiness: string;
  accessorySuggestion: string;
}

export interface UserAccount {
  id: string;
  username: string;
  displayName: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  isCreator?: boolean;
  createdAt: string;
}

export interface CreatorDailyMetric {
  date: string;
  views: number;
  uniqueVisitors: number;
  signups: number;
  posts: number;
}

export interface CreatorMemberSummary {
  id: string;
  username: string;
  displayName: string;
  hasEmail: boolean;
  hasPhone: boolean;
  postCount: number;
  hasPosted: boolean;
  createdAt: string;
}

export interface CreatorRecentPostEvent {
  id: string;
  title: string;
  occasion: string;
  authorHandle: string;
  createdAt: string;
}

export interface CreatorAnalyticsPayload {
  summary: {
    uniqueVisitors: number;
    totalViews: number;
    totalAccounts: number;
    accountsWhoPostedCount: number;
    uniquePostersCount: number;
    totalPosts: number;
    signupRatePct: number;
    accountPostingRatePct: number;
  };
  dailyTrend: CreatorDailyMetric[];
  accounts: CreatorMemberSummary[];
  recentPosts: CreatorRecentPostEvent[];
}

