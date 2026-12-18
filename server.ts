import express from "express";
import type { Request, Response } from "express";
import crypto from "crypto";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: "18mb" }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

function getGeminiErrorResponse(err: unknown): { status: number; message: string } {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes("API_KEY_INVALID") || message.includes("403") || message.includes("PERMISSION_DENIED")) {
    return {
      status: 403,
      message: "Gemini API key is missing or invalid. Please check your key in Settings > Secrets.",
    };
  }
  if (message.includes("RESOURCE_EXHAUSTED") || message.includes("429")) {
    return {
      status: 429,
      message: "AI request quota reached. Please wait a moment and try again.",
    };
  }
  return {
    status: 500,
    message: `AI processing error: ${message}`,
  };
}

function wmoCodeToLabel(code: number): string {
  if (code === 0) return "Clear Sky";
  if (code === 1) return "Mainly Clear";
  if (code === 2) return "Partly Cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Foggy";
  if (code >= 51 && code <= 57) return "Light Drizzle";
  if (code >= 61 && code <= 67) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Rain Showers";
  if (code >= 85 && code <= 86) return "Snow Showers";
  if (code >= 95) return "Thunderstorms";
  return "Mild Conditions";
}

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// --- Server-Side User Accounts & Auth Helpers ---
interface StoredUserRecord {
  id: string;
  username: string;
  displayName: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

const DATA_DIR = path.resolve(__dirname, ".data");
const USERS_FILE = path.resolve(DATA_DIR, "users.json");
const ANALYTICS_FILE = path.resolve(DATA_DIR, "analytics.json");
if (
  !USERS_FILE.startsWith(DATA_DIR + path.sep) ||
  !ANALYTICS_FILE.startsWith(DATA_DIR + path.sep)
) {
  throw new Error("Invalid data store path configuration.");
}

const CREATOR_OWNER_EMAIL = "halena.caudill@icloud.com";

function isCreatorOwner(user: StoredUserRecord): boolean {
  return Boolean(user.email) && user.email.trim().toLowerCase() === CREATOR_OWNER_EMAIL;
}

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
const revokedTokens = new Set<string>();

function readUsersStore(): StoredUserRecord[] {
  try {
    if (!fs.existsSync(USERS_FILE)) return [];
    const raw = fs.readFileSync(USERS_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredUserRecord[]) : [];
  } catch {
    return [];
  }
}

function writeUsersStore(users: StoredUserRecord[]) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), "utf-8");
}

interface DailyAnalyticsBucket {
  views: number;
  visitorIds: string[];
  signups: number;
  posts: number;
}

interface StoredAnalytics {
  totalViews: number;
  visitorIds: string[];
  posterUserIds: Record<string, number>;
  posterGuestIds: Record<string, number>;
  totalPosts: number;
  daily: Record<string, DailyAnalyticsBucket>;
  recentPosts: Array<{
    id: string;
    title: string;
    occasion: string;
    authorHandle: string;
    createdAt: string;
  }>;
}

function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function readAnalyticsStore(): StoredAnalytics {
  const empty: StoredAnalytics = {
    totalViews: 0,
    visitorIds: [],
    posterUserIds: {},
    posterGuestIds: {},
    totalPosts: 0,
    daily: {},
    recentPosts: [],
  };
  try {
    if (!fs.existsSync(ANALYTICS_FILE)) return empty;
    const raw = fs.readFileSync(ANALYTICS_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<StoredAnalytics>;
    return {
      totalViews: typeof parsed.totalViews === "number" ? parsed.totalViews : 0,
      visitorIds: Array.isArray(parsed.visitorIds) ? parsed.visitorIds : [],
      posterUserIds:
        parsed.posterUserIds && typeof parsed.posterUserIds === "object"
          ? parsed.posterUserIds
          : {},
      posterGuestIds:
        parsed.posterGuestIds && typeof parsed.posterGuestIds === "object"
          ? parsed.posterGuestIds
          : {},
      totalPosts: typeof parsed.totalPosts === "number" ? parsed.totalPosts : 0,
      daily:
        parsed.daily && typeof parsed.daily === "object" ? parsed.daily : {},
      recentPosts: Array.isArray(parsed.recentPosts) ? parsed.recentPosts : [],
    };
  } catch {
    return empty;
  }
}

function writeAnalyticsStore(store: StoredAnalytics) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(ANALYTICS_FILE, JSON.stringify(store, null, 2), "utf-8");
}

function hashVisitorFingerprint(rawVisitorId: string | undefined, req: Request): string {
  const cleanId = typeof rawVisitorId === "string" ? rawVisitorId.trim().slice(0, 80) : "";
  const fallback = `${req.ip || "unknown"}|${req.headers["user-agent"] || "ua"}`;
  return crypto
    .createHash("sha256")
    .update(cleanId || fallback)
    .digest("hex")
    .slice(0, 24);
}

function hashPassword(password: string, salt?: string): { salt: string; passwordHash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, actualSalt, 64).toString("hex");
  return { salt: actualSalt, passwordHash: derived };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(storedHash, "hex");
  if (derivedBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, storedBuf);
}

function signSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): string | null {
  if (!token || revokedTokens.has(token)) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8")) as {
      uid?: string;
      exp?: number;
    };
    if (!decoded.uid || !decoded.exp || decoded.exp < Date.now()) return null;
    return decoded.uid;
  } catch {
    return null;
  }
}

function getAuthenticatedUser(req: Request): { user: StoredUserRecord; token: string } | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  const uid = verifySessionToken(token);
  if (!uid) return null;
  const users = readUsersStore();
  const found = users.find((u) => u.id === uid);
  return found ? { user: found, token } : null;
}

function toPublicUser(u: StoredUserRecord) {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    email: u.email,
    phone: u.phone,
    avatarUrl: u.avatarUrl || "",
    isCreator: isCreatorOwner(u),
    createdAt: u.createdAt,
  };
}

function isValidUsername(name: string): boolean {
  return /^[a-zA-Z0-9._-]{3,24}$/.test(name);
}

function isValidEmail(email: string): boolean {
  return Boolean(email) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 120;
}

function isValidPhone(phone: string): boolean {
  return phone === "" || /^[+\d\s().-]{7,24}$/.test(phone);
}

const AVATAR_DATA_URL_REGEX = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const MAX_AVATAR_URL_LENGTH = 600_000;

function isValidAvatarUrl(value: string): boolean {
  if (value === "") return true;
  if (value.length > MAX_AVATAR_URL_LENGTH) return false;
  return AVATAR_DATA_URL_REGEX.test(value);
}

app.post("/api/auth/register", (req: Request, res: Response) => {
  const body = req.body as {
    username?: string;
    password?: string;
    displayName?: string;
    email?: string;
    phone?: string;
    avatarUrl?: string;
  };
  const username = (body.username || "").trim();
  const password = body.password || "";
  const displayName = (body.displayName || username).trim().slice(0, 48);
  const email = (body.email || "").trim().toLowerCase();
  const phone = (body.phone || "").trim();
  const avatarUrl = typeof body.avatarUrl === "string" ? body.avatarUrl.trim() : "";

  if (!isValidUsername(username)) {
    res.status(400).json({
      error: "Username must be 3–24 characters using letters, numbers, dots, underscores, or hyphens.",
    });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: "Password must be at least 8 characters long." });
    return;
  }
  if (!email) {
    res.status(400).json({ error: "Please enter your email address." });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: "Please enter a valid email address." });
    return;
  }
  if (!isValidPhone(phone)) {
    res.status(400).json({ error: "Please enter a valid phone number." });
    return;
  }
  if (!isValidAvatarUrl(avatarUrl)) {
    res.status(400).json({ error: "Profile picture must be a valid PNG, JPG, WebP, or GIF image under 450 KB." });
    return;
  }

  const users = readUsersStore();
  if (users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
    res.status(409).json({ error: "That username is already taken." });
    return;
  }
  if (users.some((u) => u.email && u.email.toLowerCase() === email)) {
    res.status(409).json({ error: "That email is already linked to an account." });
    return;
  }

  const { salt, passwordHash } = hashPassword(password);
  const newUser: StoredUserRecord = {
    id: `usr_${crypto.randomUUID()}`,
    username,
    displayName: displayName || username,
    email,
    phone,
    avatarUrl,
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  writeUsersStore(users);

  // Record signup in daily analytics
  const analytics = readAnalyticsStore();
  const today = getTodayDateKey();
  const bucket = analytics.daily[today] || {
    views: 0,
    visitorIds: [],
    signups: 0,
    posts: 0,
  };
  bucket.signups += 1;
  analytics.daily[today] = bucket;
  writeAnalyticsStore(analytics);

  const token = signSessionToken(newUser.id);
  res.status(201).json({ token, user: toPublicUser(newUser) });
});

app.post("/api/auth/login", (req: Request, res: Response) => {
  const body = req.body as { identifier?: string; password?: string };
  const identifier = (body.identifier || "").trim().toLowerCase();
  const password = body.password || "";

  if (!identifier || !password) {
    res.status(400).json({ error: "Enter your username or email and password." });
    return;
  }

  const users = readUsersStore();
  const found = users.find(
    (u) =>
      u.username.toLowerCase() === identifier ||
      (u.email && u.email.toLowerCase() === identifier)
  );

  if (!found || !verifyPassword(password, found.salt, found.passwordHash)) {
    res.status(401).json({ error: "Invalid username/email or password." });
    return;
  }

  const token = signSessionToken(found.id);
  res.json({ token, user: toPublicUser(found) });
});

app.get("/api/auth/me", (req: Request, res: Response) => {
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    res.status(401).json({ error: "Not signed in." });
    return;
  }
  res.json({ user: toPublicUser(auth.user) });
});

app.patch("/api/auth/profile", (req: Request, res: Response) => {
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    res.status(401).json({ error: "Please sign in to update your profile." });
    return;
  }

  const body = req.body as {
    username?: string;
    displayName?: string;
    email?: string;
    phone?: string;
    avatarUrl?: string;
  };
  const nextUsername = (body.username ?? auth.user.username).trim();
  const nextDisplayName = (body.displayName ?? auth.user.displayName).trim().slice(0, 48);
  const nextEmail = (body.email ?? auth.user.email).trim().toLowerCase();
  const nextPhone = (body.phone ?? auth.user.phone).trim();
  const nextAvatarUrl =
    body.avatarUrl !== undefined
      ? (typeof body.avatarUrl === "string" ? body.avatarUrl.trim() : "")
      : auth.user.avatarUrl || "";

  if (!isValidUsername(nextUsername)) {
    res.status(400).json({
      error: "Username must be 3–24 characters using letters, numbers, dots, underscores, or hyphens.",
    });
    return;
  }
  if (!nextEmail) {
    res.status(400).json({ error: "Email address is required." });
    return;
  }
  if (!isValidEmail(nextEmail)) {
    res.status(400).json({ error: "Please enter a valid email address." });
    return;
  }
  if (!isValidPhone(nextPhone)) {
    res.status(400).json({ error: "Please enter a valid phone number." });
    return;
  }
  if (!isValidAvatarUrl(nextAvatarUrl)) {
    res.status(400).json({ error: "Profile picture must be a valid PNG, JPG, WebP, or GIF image under 450 KB." });
    return;
  }

  const users = readUsersStore();
  if (
    users.some(
      (u) =>
        u.id !== auth.user.id &&
        u.username.toLowerCase() === nextUsername.toLowerCase()
    )
  ) {
    res.status(409).json({ error: "That username is already in use." });
    return;
  }
  if (
    users.some(
      (u) =>
        u.id !== auth.user.id &&
        u.email &&
        u.email.toLowerCase() === nextEmail
    )
  ) {
    res.status(409).json({ error: "That email is already linked to another account." });
    return;
  }

  const idx = users.findIndex((u) => u.id === auth.user.id);
  if (idx === -1) {
    res.status(404).json({ error: "Account not found." });
    return;
  }

  users[idx] = {
    ...users[idx],
    username: nextUsername,
    displayName: nextDisplayName || nextUsername,
    email: nextEmail,
    phone: nextPhone,
    avatarUrl: nextAvatarUrl,
  };
  writeUsersStore(users);

  res.json({ user: toPublicUser(users[idx]) });
});

app.patch("/api/auth/password", (req: Request, res: Response) => {
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    res.status(401).json({ error: "Please sign in to change your password." });
    return;
  }

  const body = req.body as { currentPassword?: string; newPassword?: string };
  const currentPassword = body.currentPassword || "";
  const newPassword = body.newPassword || "";

  if (!verifyPassword(currentPassword, auth.user.salt, auth.user.passwordHash)) {
    res.status(403).json({ error: "Current password is incorrect." });
    return;
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: "New password must be at least 8 characters long." });
    return;
  }

  const users = readUsersStore();
  const idx = users.findIndex((u) => u.id === auth.user.id);
  if (idx === -1) {
    res.status(404).json({ error: "Account not found." });
    return;
  }

  const { salt, passwordHash } = hashPassword(newPassword);
  users[idx] = {
    ...users[idx],
    salt,
    passwordHash,
  };
  writeUsersStore(users);

  res.json({ ok: true });
});

app.post("/api/auth/logout", (req: Request, res: Response) => {
  const auth = getAuthenticatedUser(req);
  if (auth) {
    revokedTokens.add(auth.token);
  }
  res.json({ ok: true });
});

// --- Public Site Analytics Ingestion ---
app.post("/api/analytics/visit", (req: Request, res: Response) => {
  const body = (req.body || {}) as { visitorId?: string };
  const visitorHash = hashVisitorFingerprint(body.visitorId, req);
  const analytics = readAnalyticsStore();
  const today = getTodayDateKey();

  analytics.totalViews += 1;
  if (!analytics.visitorIds.includes(visitorHash) && analytics.visitorIds.length < 50000) {
    analytics.visitorIds.push(visitorHash);
  }

  const bucket = analytics.daily[today] || {
    views: 0,
    visitorIds: [],
    signups: 0,
    posts: 0,
  };
  bucket.views += 1;
  if (!bucket.visitorIds.includes(visitorHash) && bucket.visitorIds.length < 25000) {
    bucket.visitorIds.push(visitorHash);
  }
  analytics.daily[today] = bucket;
  writeAnalyticsStore(analytics);

  res.json({ ok: true });
});

app.post("/api/analytics/post-event", (req: Request, res: Response) => {
  const body = (req.body || {}) as {
    title?: string;
    occasion?: string;
    visitorId?: string;
  };
  const title = (typeof body.title === "string" ? body.title : "Untitled Look")
    .trim()
    .slice(0, 100);
  const occasion = (typeof body.occasion === "string" ? body.occasion : "Everyday")
    .trim()
    .slice(0, 40);

  const auth = getAuthenticatedUser(req);
  const visitorHash = hashVisitorFingerprint(body.visitorId, req);
  const analytics = readAnalyticsStore();
  const today = getTodayDateKey();

  analytics.totalPosts += 1;

  let authorHandle = "@guest";
  if (auth) {
    analytics.posterUserIds[auth.user.id] =
      (analytics.posterUserIds[auth.user.id] || 0) + 1;
    authorHandle = `@${auth.user.username}`;
  } else {
    analytics.posterGuestIds[visitorHash] =
      (analytics.posterGuestIds[visitorHash] || 0) + 1;
  }

  const bucket = analytics.daily[today] || {
    views: 0,
    visitorIds: [],
    signups: 0,
    posts: 0,
  };
  bucket.posts += 1;
  analytics.daily[today] = bucket;

  analytics.recentPosts = [
    {
      id: `evt_${crypto.randomUUID().slice(0, 8)}`,
      title: title || "Untitled Look",
      occasion: occasion || "Everyday",
      authorHandle,
      createdAt: new Date().toISOString(),
    },
    ...analytics.recentPosts,
  ].slice(0, 25);

  writeAnalyticsStore(analytics);
  res.json({ ok: true });
});

// --- Creator Analytics (Restricted Strictly to Halena.caudill@icloud.com) ---
app.get("/api/creator/analytics", (req: Request, res: Response) => {
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    res.status(401).json({ error: "Please sign in to view creator analytics." });
    return;
  }
  if (!isCreatorOwner(auth.user)) {
    res.status(403).json({
      error: "Access restricted to the site owner account.",
    });
    return;
  }

  const users = readUsersStore();
  const analytics = readAnalyticsStore();

  const accounts = users
    .map((u) => {
      const postCount = analytics.posterUserIds[u.id] || 0;
      return {
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        hasEmail: Boolean(u.email),
        hasPhone: Boolean(u.phone),
        postCount,
        hasPosted: postCount > 0,
        createdAt: u.createdAt,
      };
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const accountsWhoPostedCount = accounts.filter((a) => a.hasPosted).length;
  const guestPostersCount = Object.values(analytics.posterGuestIds).filter(
    (count) => count > 0
  ).length;
  const uniquePostersCount = accountsWhoPostedCount + guestPostersCount;
  const uniqueVisitors = analytics.visitorIds.length;
  const totalAccounts = accounts.length;

  const dailyTrend: Array<{
    date: string;
    views: number;
    uniqueVisitors: number;
    signups: number;
    posts: number;
  }> = [];

  for (let i = 13; i >= 0; i -= 1) {
    const dt = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const dateKey = dt.toISOString().slice(0, 10);
    const bucket = analytics.daily[dateKey];
    const usersJoinedOnDay = users.filter((u) =>
      u.createdAt.startsWith(dateKey)
    ).length;

    dailyTrend.push({
      date: dateKey,
      views: bucket?.views || 0,
      uniqueVisitors: bucket?.visitorIds?.length || 0,
      signups: Math.max(bucket?.signups || 0, usersJoinedOnDay),
      posts: bucket?.posts || 0,
    });
  }

  res.json({
    summary: {
      uniqueVisitors,
      totalViews: analytics.totalViews,
      totalAccounts,
      accountsWhoPostedCount,
      uniquePostersCount,
      totalPosts: analytics.totalPosts,
      signupRatePct:
        uniqueVisitors > 0
          ? Math.round((totalAccounts / uniqueVisitors) * 1000) / 10
          : 0,
      accountPostingRatePct:
        totalAccounts > 0
          ? Math.round((accountsWhoPostedCount / totalAccounts) * 1000) / 10
          : 0,
    },
    dailyTrend,
    accounts,
    recentPosts: analytics.recentPosts,
  });
});

app.get("/api/weather", async (req: Request, res: Response) => {
  try {
    const cityQuery = typeof req.query.city === "string" ? req.query.city.trim() : "";
    let lat = typeof req.query.lat === "string" ? Number(req.query.lat) : NaN;
    let lon = typeof req.query.lon === "string" ? Number(req.query.lon) : NaN;
    let locationName = typeof req.query.name === "string" ? req.query.name.trim() : "";

    if (cityQuery) {
      const geoUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
      geoUrl.searchParams.set("name", cityQuery);
      geoUrl.searchParams.set("count", "1");
      geoUrl.searchParams.set("language", "en");
      geoUrl.searchParams.set("format", "json");

      const geoRes = await fetch(geoUrl.toString());
      if (!geoRes.ok) {
        res.status(502).json({ error: "Unable to resolve city location." });
        return;
      }
      const geoJson = (await geoRes.json()) as {
        results?: Array<{
          name: string;
          admin1?: string;
          country?: string;
          latitude: number;
          longitude: number;
        }>;
      };
      const first = geoJson.results?.[0];
      if (!first) {
        res.status(404).json({ error: `No location found matching "${cityQuery}".` });
        return;
      }
      lat = first.latitude;
      lon = first.longitude;
      locationName = [first.name, first.admin1 || first.country].filter(Boolean).join(", ");
    }

    if (Number.isNaN(lat) || Number.isNaN(lon)) {
      lat = 37.323;
      lon = -122.0322;
      locationName = "Cupertino, CA";
    } else if (!locationName) {
      try {
        const revUrl = new URL("https://nominatim.openstreetmap.org/reverse");
        revUrl.searchParams.set("lat", String(lat));
        revUrl.searchParams.set("lon", String(lon));
        revUrl.searchParams.set("format", "json");
        const revRes = await fetch(revUrl.toString(), {
          headers: { "User-Agent": "AtelierWardrobeApp/1.0" },
        });
        if (revRes.ok) {
          const revJson = (await revRes.json()) as {
            address?: { city?: string; town?: string; village?: string; state?: string };
          };
          const city = revJson.address?.city || revJson.address?.town || revJson.address?.village;
          const state = revJson.address?.state;
          if (city) {
            locationName = [city, state].filter(Boolean).join(", ");
          }
        }
      } catch {
        // Fallback to coordinate label if reverse geocoding is unavailable
      }
      if (!locationName) {
        locationName = `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;
      }
    }

    const forecastUrl = new URL("https://api.open-meteo.com/v1/forecast");
    forecastUrl.searchParams.set("latitude", String(lat));
    forecastUrl.searchParams.set("longitude", String(lon));
    forecastUrl.searchParams.set(
      "current",
      "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m"
    );
    forecastUrl.searchParams.set(
      "daily",
      "temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max"
    );
    forecastUrl.searchParams.set("temperature_unit", "fahrenheit");
    forecastUrl.searchParams.set("wind_speed_unit", "mph");
    forecastUrl.searchParams.set("timezone", "auto");
    forecastUrl.searchParams.set("forecast_days", "1");

    const weatherRes = await fetch(forecastUrl.toString());
    if (!weatherRes.ok) {
      res.status(502).json({ error: "Weather forecast service returned an error." });
      return;
    }

    const w = (await weatherRes.json()) as {
      current: {
        temperature_2m: number;
        apparent_temperature: number;
        relative_humidity_2m: number;
        is_day: number;
        weather_code: number;
        wind_speed_10m: number;
      };
      daily: {
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        precipitation_probability_max: number[];
        uv_index_max: number[];
      };
    };

    const tempF = Math.round(w.current.temperature_2m);
    const feelsF = Math.round(w.current.apparent_temperature);
    const highF = Math.round(w.daily.temperature_2m_max[0] ?? tempF);
    const lowF = Math.round(w.daily.temperature_2m_min[0] ?? tempF);
    const toC = (f: number) => Math.round(((f - 32) * 5) / 9);

    res.json({
      locationName,
      latitude: lat,
      longitude: lon,
      temperatureF: tempF,
      temperatureC: toC(tempF),
      feelsLikeF: feelsF,
      feelsLikeC: toC(feelsF),
      highF,
      lowF,
      highC: toC(highF),
      lowC: toC(lowF),
      conditionCode: w.current.weather_code,
      conditionLabel: wmoCodeToLabel(w.current.weather_code),
      precipitationChance: Math.round(w.daily.precipitation_probability_max[0] ?? 0),
      windMph: Math.round(w.current.wind_speed_10m),
      humidity: Math.round(w.current.relative_humidity_2m),
      uvIndex: Math.round(w.daily.uv_index_max[0] ?? 0),
      isDay: w.current.is_day === 1,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch weather";
    res.status(500).json({ error: message });
  }
});

app.post("/api/wardrobe/identify", async (req: Request, res: Response) => {
  try {
    const { imageBase64, mimeType, hint } = req.body as {
      imageBase64?: string;
      mimeType?: string;
      hint?: string;
    };

    if (!imageBase64 || !mimeType) {
      res.status(400).json({ error: "Image data and MIME type are required." });
      return;
    }

    const cleanBase64 = imageBase64.includes(",") ? imageBase64.split(",")[1] : imageBase64;

    const promptText = [
      "Identify every distinct clothing item, footwear pair, bag, or accessory visible in this image.",
      "If it is a single garment or accessory, return 1 entry. If it is a full outfit or flat-lay, return each visible piece separately (up to 6 items).",
      "Assign each item to exactly one category from: Tops, Bottoms, Outerwear, Dresses & Suits, Footwear, Bags, Accessories.",
      "If a brand label, monogram, or store tag is clearly visible, include it in source; otherwise return an empty string for source.",
      "Provide accurate boundingBox coordinates in percentages (0-100) for x (left), y (top), width, and height so each item can be cropped cleanly.",
      hint ? `User note about this photo: ${hint}` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      system_instruction:
        "You are an expert luxury fashion archivist and personal stylist. Inspect garment construction, silhouette, fabric weave, color tone, and accessories accurately.",
      input: [
        {
          type: "image",
          mime_type: mimeType,
          data: cleanBase64,
        },
        {
          type: "text",
          text: promptText,
        },
      ],
      generation_config: {
        thinking_level: "low",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string", description: "Concise editorial name, e.g. Camel Wool Trench Coat" },
                  category: {
                    type: "string",
                    enum: ["Tops", "Bottoms", "Outerwear", "Dresses & Suits", "Footwear", "Bags", "Accessories"],
                  },
                  subcategory: { type: "string", description: "Specific type such as Oxford Shirt, Loafers, Sunglasses, Tote" },
                  primaryColor: { type: "string" },
                  colorHex: { type: "string", description: "Hex color code like #C19A6B" },
                  material: { type: "string", description: "Estimated fabric or material, e.g. Brushed Wool, Full-Grain Leather" },
                  pattern: { type: "string", description: "Solid, Striped, Plaid, Ribbed, etc." },
                  source: { type: "string", description: "Visible brand or store name if clearly readable, otherwise empty string" },
                  weatherTier: {
                    type: "string",
                    enum: ["All-Season", "Warm", "Mild", "Cool", "Cold", "Rain-Ready"],
                  },
                  minTempF: { type: "integer" },
                  maxTempF: { type: "integer" },
                  formality: {
                    type: "string",
                    enum: ["Casual", "Smart Casual", "Formal", "Athletic"],
                  },
                  stylingNotes: { type: "string", description: "Short 1-sentence pairing guidance" },
                  confidence: { type: "number", description: "0 to 1 confidence score" },
                  boundingBox: {
                    type: "object",
                    properties: {
                      x: { type: "number" },
                      y: { type: "number" },
                      width: { type: "number" },
                      height: { type: "number" },
                    },
                    required: ["x", "y", "width", "height"],
                  },
                },
                required: [
                  "name",
                  "category",
                  "subcategory",
                  "primaryColor",
                  "colorHex",
                  "material",
                  "pattern",
                  "source",
                  "weatherTier",
                  "minTempF",
                  "maxTempF",
                  "formality",
                  "stylingNotes",
                  "confidence",
                  "boundingBox",
                ],
              },
            },
          },
          required: ["items"],
        },
      },
      store: false,
    });

    const raw = interaction.output_text?.trim() || '{"items":[]}';
    const parsed = JSON.parse(raw) as { items?: unknown[] };
    res.json({ items: parsed.items ?? [] });
  } catch (err) {
    const { status, message } = getGeminiErrorResponse(err);
    res.status(status).json({ error: message });
  }
});

app.post("/api/outfits/suggest", async (req: Request, res: Response) => {
  try {
    const { weather, occasion, wardrobeItems } = req.body as {
      weather?: Record<string, unknown>;
      occasion?: string;
      wardrobeItems?: Array<{
        id: string;
        name: string;
        category: string;
        primaryColor: string;
        material: string;
        weatherTier: string;
        minTempF: number;
        maxTempF: number;
        formality: string;
      }>;
    };

    if (!wardrobeItems || wardrobeItems.length === 0) {
      res.status(400).json({ error: "Add at least a few wardrobe items before generating outfits." });
      return;
    }

    const prompt = [
      `Current weather in ${String(weather?.locationName ?? "user location")}:`,
      `Temperature ${String(weather?.temperatureF ?? 65)}°F (feels like ${String(weather?.feelsLikeF ?? 65)}°F),`,
      `High ${String(weather?.highF ?? 70)}°F / Low ${String(weather?.lowF ?? 55)}°F,`,
      `Condition: ${String(weather?.conditionLabel ?? "Clear")},`,
      `Precipitation chance: ${String(weather?.precipitationChance ?? 0)}%, Wind: ${String(weather?.windMph ?? 5)} mph.`,
      `Target occasion: ${occasion || "Everyday"}.`,
      `Available wardrobe items JSON: ${JSON.stringify(wardrobeItems)}`,
      "Create up to 3 cohesive, weather-appropriate outfits using ONLY exact item IDs from the provided wardrobeItems list.",
      "Each outfit should pair complementary colors and appropriate thermal layering (include Footwear and Bags/Accessories when available in the closet).",
    ].join("\n");

    const interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      system_instruction:
        "You are a discerning editorial wardrobe stylist. Never invent item IDs that are not present in wardrobeItems.",
      input: prompt,
      generation_config: {
        thinking_level: "low",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            outfits: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  outfitTitle: { type: "string" },
                  itemIds: {
                    type: "array",
                    items: { type: "string" },
                  },
                  weatherRationale: { type: "string" },
                  layeringTip: { type: "string" },
                  occasionFit: { type: "string" },
                },
                required: [
                  "outfitTitle",
                  "itemIds",
                  "weatherRationale",
                  "layeringTip",
                  "occasionFit",
                ],
              },
            },
          },
          required: ["outfits"],
        },
      },
      store: false,
    });

    const raw = interaction.output_text?.trim() || '{"outfits":[]}';
    const parsed = JSON.parse(raw) as { outfits?: unknown[] };
    res.json({ outfits: parsed.outfits ?? [] });
  } catch (err) {
    const { status, message } = getGeminiErrorResponse(err);
    res.status(status).json({ error: message });
  }
});

app.post("/api/tryon/analyze", async (req: Request, res: Response) => {
  try {
    const { avatarImageBase64, avatarMimeType, selectedItems, weatherSummary } = req.body as {
      avatarImageBase64?: string;
      avatarMimeType?: string;
      selectedItems?: Array<{
        name: string;
        category: string;
        primaryColor: string;
        material: string;
        formality: string;
        weatherTier: string;
      }>;
      weatherSummary?: string;
    };

    if (!selectedItems || selectedItems.length === 0) {
      res.status(400).json({ error: "Select at least one item to analyze in Virtual Try-On." });
      return;
    }

    const textPrompt = [
      "Analyze this virtual try-on outfit combination.",
      `Selected items: ${JSON.stringify(selectedItems)}.`,
      weatherSummary ? `Current weather context: ${weatherSummary}.` : "",
      avatarImageBase64
        ? "A photo of the wearer/model is attached—consider silhouette balance, skin tone/contrast harmony, and proportions."
        : "Evaluate silhouette balance, color harmony, texture pairing, and practical comfort.",
    ]
      .filter(Boolean)
      .join("\n");

    const inputPayload =
      avatarImageBase64 && avatarMimeType
        ? [
            {
              type: "image" as const,
              mime_type: avatarMimeType,
              data: avatarImageBase64.includes(",")
                ? avatarImageBase64.split(",")[1]
                : avatarImageBase64,
            },
            { type: "text" as const, text: textPrompt },
          ]
        : textPrompt;

    const interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      system_instruction:
        "You are a luxury atelier fitting specialist. Provide concise, actionable, encouraging fit and styling guidance.",
      input: inputPayload,
      generation_config: {
        thinking_level: "low",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            overallImpression: { type: "string" },
            colorHarmony: { type: "string" },
            proportionNotes: { type: "string" },
            weatherReadiness: { type: "string" },
            accessorySuggestion: { type: "string" },
          },
          required: [
            "overallImpression",
            "colorHarmony",
            "proportionNotes",
            "weatherReadiness",
            "accessorySuggestion",
          ],
        },
      },
      store: false,
    });

    const raw = interaction.output_text?.trim() || "{}";
    res.json(JSON.parse(raw));
  } catch (err) {
    const { status, message } = getGeminiErrorResponse(err);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === "true" ? false : { server: httpServer },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*path}", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Atelier server running at http://localhost:${PORT}`);
  });
}

startServer();
