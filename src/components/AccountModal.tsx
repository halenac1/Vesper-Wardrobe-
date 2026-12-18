import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Check,
  AlertCircle,
  LogOut,
  Sun,
  Moon,
  User,
  Lock,
  Mail,
  Phone,
  Eye,
  EyeOff,
  Camera,
  Trash2,
} from "lucide-react";
import type { UserAccount } from "../types/wardrobe";

const ACCEPTED_AVATAR_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

function resizeImageToAvatarDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!ACCEPTED_AVATAR_TYPES.has(file.type)) {
      reject(new Error("Please choose a PNG, JPG, WebP, or GIF image."));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error("Please choose an image smaller than 10 MB."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that image file."));
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      const img = new Image();
      img.onerror = () => reject(new Error("Could not load that image."));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Unable to process image in this browser."));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        const output = canvas.toDataURL("image/jpeg", 0.85);
        resolve(output);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserAccount | null;
  authToken: string | null;
  theme: "light" | "dark";
  onChangeTheme: (theme: "light" | "dark") => void;
  onAuthSuccess: (user: UserAccount, token: string) => void;
  onProfileUpdated: (user: UserAccount) => void;
  onSignedOut: () => void;
}

export function AccountModal({
  isOpen,
  onClose,
  user,
  authToken,
  theme,
  onChangeTheme,
  onAuthSuccess,
  onProfileUpdated,
  onSignedOut,
}: AccountModalProps) {
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [identifier, setIdentifier] = useState("");
  const [regUsername, setRegUsername] = useState("");
  const [regDisplayName, setRegDisplayName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regAvatarUrl, setRegAvatarUrl] = useState("");
  const [password, setPassword] = useState("");

  // Signed-in profile state
  const [editUsername, setEditUsername] = useState("");
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAvatarUrl, setEditAvatarUrl] = useState("");

  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [showChangePasswords, setShowChangePasswords] = useState(false);

  const regAvatarInputRef = useRef<HTMLInputElement | null>(null);
  const editAvatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (user) {
      setEditUsername(user.username);
      setEditDisplayName(user.displayName);
      setEditEmail(user.email);
      setEditPhone(user.phone);
      setEditAvatarUrl(user.avatarUrl || "");
    }
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [user, isOpen]);

  async function handleAvatarSelected(
    e: React.ChangeEvent<HTMLInputElement>,
    target: "register" | "edit"
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErrorMsg(null);
    try {
      const processed = await resizeImageToAvatarDataUrl(file);
      if (target === "register") {
        setRegAvatarUrl(processed);
      } else {
        setEditAvatarUrl(processed);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load profile picture."
      );
    }
  }

  if (!isOpen) return null;

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setIsBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: UserAccount;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        throw new Error(data.error || "Sign-in failed.");
      }
      setPassword("");
      onAuthSuccess(data.user, data.token);
      setSuccessMsg(`Signed in as @${data.user.username}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setIsBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: regUsername,
          displayName: regDisplayName || regUsername,
          email: regEmail,
          phone: regPhone,
          avatarUrl: regAvatarUrl,
          password,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: UserAccount;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        throw new Error(data.error || "Could not create account.");
      }
      setPassword("");
      setRegAvatarUrl("");
      onAuthSuccess(data.user, data.token);
      setSuccessMsg(`Welcome to Vesper, @${data.user.username}`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to create account."
      );
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    setIsBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          username: editUsername,
          displayName: editDisplayName,
          email: editEmail,
          phone: editPhone,
          avatarUrl: editAvatarUrl,
        }),
      });
      const data = (await res.json()) as {
        user?: UserAccount;
        error?: string;
      };
      if (!res.ok || !data.user) {
        throw new Error(data.error || "Could not update profile.");
      }
      onProfileUpdated(data.user);
      setSuccessMsg("Profile, picture, and linked contact details updated.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    if (newPassword !== confirmPassword) {
      setErrorMsg("New password and confirmation do not match.");
      return;
    }
    setIsBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/auth/password", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Could not update password.");
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMsg("Password updated securely.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Password change failed.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleLogout() {
    if (authToken) {
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: { Authorization: `Bearer ${authToken}` },
        });
      } catch {
        // Ignore network errors on logout
      }
    }
    onSignedOut();
    setSuccessMsg(null);
    setErrorMsg(null);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Account and Appearance"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#1B1A18] w-full md:max-w-xl rounded-t-3xl md:rounded-3xl border border-[#E6E2DA] dark:border-[#2E2B27] overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="md:hidden w-10 h-1.5 bg-[#D6D0C4] dark:bg-[#3A3631] rounded-full mx-auto mt-3" />

        <div className="px-5 sm:px-6 py-4 border-b border-[#E6E2DA] dark:border-[#2E2B27] flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#635E56] dark:text-[#A39D93]">
              {user ? `Signed in as @${user.username}` : "Vesper Member Access"}
            </p>
            <h2 className="font-editorial text-xl sm:text-2xl text-[#171614] dark:text-[#F4F1EA]">
              {user ? "Account & Preferences" : "Sign In or Join Vesper"}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close account dialog"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#F2EFE9] dark:hover:bg-[#262421] text-[#171614] dark:text-[#F4F1EA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          {/* Appearance Switcher */}
          <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#F2EFE9] dark:border-[#2E2B27]">
            <div>
              <p className="text-sm font-medium text-[#171614] dark:text-[#F4F1EA]">
                Appearance
              </p>
              <p className="text-xs text-[#635E56] dark:text-[#A39D93]">
                Switch Vesper between daylight alabaster and obsidian night
              </p>
            </div>
            <div className="inline-flex p-1 bg-[#F2EFE9] dark:bg-[#262421] rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => onChangeTheme("light")}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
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
                onClick={() => onChangeTheme("dark")}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  theme === "dark"
                    ? "bg-[#111110] text-[#F4F1EA] shadow-xs"
                    : "text-[#635E56] dark:text-[#A39D93]"
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Dark
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-2xl p-3.5 flex items-start gap-2.5 text-sm text-red-900 dark:text-red-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>{errorMsg}</p>
            </div>
          )}

          {successMsg && (
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-2xl p-3.5 flex items-start gap-2.5 text-sm text-emerald-900 dark:text-emerald-200">
              <Check className="w-4 h-4 shrink-0 mt-0.5" />
              <p>{successMsg}</p>
            </div>
          )}

          {!user ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 p-1 bg-[#F2EFE9] dark:bg-[#262421] rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setErrorMsg(null);
                  }}
                  className={`min-h-[40px] text-sm font-medium rounded-lg cursor-pointer transition-colors ${
                    authMode === "login"
                      ? "bg-white dark:bg-[#111110] text-[#171614] dark:text-[#F4F1EA] shadow-xs"
                      : "text-[#635E56] dark:text-[#A39D93]"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("register");
                    setErrorMsg(null);
                  }}
                  className={`min-h-[40px] text-sm font-medium rounded-lg cursor-pointer transition-colors ${
                    authMode === "register"
                      ? "bg-white dark:bg-[#111110] text-[#171614] dark:text-[#F4F1EA] shadow-xs"
                      : "text-[#635E56] dark:text-[#A39D93]"
                  }`}
                >
                  Create Account
                </button>
              </div>

              {authMode === "login" ? (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                      Username or Linked Email
                    </label>
                    <input
                      type="text"
                      name="username"
                      autoComplete="username"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="username or you@example.com"
                      className="w-full min-h-[44px] px-3.5 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA] focus:outline-none focus:border-[#171614] dark:focus:border-[#F4F1EA]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showAuthPassword ? "text" : "password"}
                        name="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full min-h-[44px] pl-3.5 pr-11 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA] focus:outline-none focus:border-[#171614] dark:focus:border-[#F4F1EA]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAuthPassword((v) => !v)}
                        aria-label={showAuthPassword ? "Hide password" : "Show password"}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#635E56] dark:text-[#A39D93] hover:text-[#171614] dark:hover:text-[#F4F1EA] cursor-pointer"
                      >
                        {showAuthPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="w-full min-h-[46px] px-5 py-2.5 bg-[#171614] dark:bg-[#F4F1EA] text-[#FAF9F6] dark:text-[#111110] text-sm font-medium rounded-xl hover:opacity-90 cursor-pointer disabled:opacity-50"
                  >
                    {isBusy ? "Signing In..." : "Sign In"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-4">
                  {/* Optional Profile Picture Picker */}
                  <div className="flex items-center gap-4 pb-1">
                    <div className="w-16 h-16 rounded-full bg-[#F2EFE9] dark:bg-[#262421] border border-[#E6E2DA] dark:border-[#2E2B27] overflow-hidden flex items-center justify-center shrink-0">
                      {regAvatarUrl ? (
                        <img
                          src={regAvatarUrl}
                          alt="Profile preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Camera className="w-5 h-5 text-[#7A746B] dark:text-[#A39D93]" />
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-[#171614] dark:text-[#F4F1EA]">
                        Profile Picture <span className="text-[#635E56] dark:text-[#A39D93] font-normal">(optional)</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={regAvatarInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={(e) => handleAvatarSelected(e, "register")}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => regAvatarInputRef.current?.click()}
                          className="min-h-[34px] px-3 py-1 bg-[#F2EFE9] dark:bg-[#262421] hover:bg-[#E6E2DA] dark:hover:bg-[#322F2B] text-[#171614] dark:text-[#F4F1EA] text-xs font-medium rounded-lg cursor-pointer"
                        >
                          {regAvatarUrl ? "Change Photo" : "Upload Photo"}
                        </button>
                        {regAvatarUrl && (
                          <button
                            type="button"
                            onClick={() => setRegAvatarUrl("")}
                            aria-label="Remove profile picture"
                            className="min-h-[34px] px-2.5 py-1 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-medium rounded-lg inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                        Username
                      </label>
                      <input
                        type="text"
                        name="username"
                        autoComplete="username"
                        required
                        value={regUsername}
                        onChange={(e) => setRegUsername(e.target.value)}
                        placeholder="e.g. clara.vance"
                        className="w-full min-h-[44px] px-3.5 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                        Display Name
                      </label>
                      <input
                        type="text"
                        name="name"
                        autoComplete="name"
                        value={regDisplayName}
                        onChange={(e) => setRegDisplayName(e.target.value)}
                        placeholder="e.g. Clara Vance"
                        className="w-full min-h-[44px] px-3.5 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        name="email"
                        autoComplete="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full min-h-[44px] px-3.5 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                        Linked Phone (optional)
                      </label>
                      <input
                        type="tel"
                        name="tel"
                        autoComplete="tel"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="+1 (555) 234-5678"
                        className="w-full min-h-[44px] px-3.5 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showAuthPassword ? "text" : "password"}
                        name="new-password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 8 characters"
                        className="w-full min-h-[44px] pl-3.5 pr-11 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAuthPassword((v) => !v)}
                        aria-label={showAuthPassword ? "Hide password" : "Show password"}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#635E56] dark:text-[#A39D93] hover:text-[#171614] dark:hover:text-[#F4F1EA] cursor-pointer"
                      >
                        {showAuthPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="w-full min-h-[46px] px-5 py-2.5 bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-sm font-medium rounded-xl hover:opacity-95 cursor-pointer disabled:opacity-50"
                  >
                    {isBusy ? "Creating Account..." : "Create Account"}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Edit Profile, Username, Linked Email & Phone */}
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-medium text-[#171614] dark:text-[#F4F1EA]">
                  <User className="w-4 h-4" />
                  <span>Profile Picture, Username & Contact</span>
                </div>

                {/* Signed-in Profile Picture Editor */}
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-[#F2EFE9] dark:bg-[#262421] border border-[#E6E2DA] dark:border-[#2E2B27] overflow-hidden flex items-center justify-center shrink-0">
                    {editAvatarUrl ? (
                      <img
                        src={editAvatarUrl}
                        alt="Your profile picture"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-editorial text-xl text-[#635E56] dark:text-[#A39D93] uppercase">
                        {(editDisplayName || editUsername || "V").slice(0, 1)}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-[#171614] dark:text-[#F4F1EA]">
                      Profile Picture
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={editAvatarInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={(e) => handleAvatarSelected(e, "edit")}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => editAvatarInputRef.current?.click()}
                        className="min-h-[36px] px-3 py-1 bg-[#F2EFE9] dark:bg-[#262421] hover:bg-[#E6E2DA] dark:hover:bg-[#322F2B] text-[#171614] dark:text-[#F4F1EA] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        {editAvatarUrl ? "Change Photo" : "Upload Photo"}
                      </button>
                      {editAvatarUrl && (
                        <button
                          type="button"
                          onClick={() => setEditAvatarUrl("")}
                          className="min-h-[36px] px-2.5 py-1 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-medium rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                      Username
                    </label>
                    <input
                      type="text"
                      required
                      value={editUsername}
                      onChange={(e) => setEditUsername(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={editDisplayName}
                      onChange={(e) => setEditDisplayName(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                      <Mail className="w-3.5 h-3.5" />
                      Linked Email
                    </label>
                    <input
                      type="email"
                      required
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-h-[42px] px-3.5 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-medium text-[#635E56] dark:text-[#A39D93] mb-1">
                      <Phone className="w-3.5 h-3.5" />
                      Linked Phone Number
                    </label>
                    <input
                      type="tel"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      placeholder="+1 (555) 234-5678"
                      className="w-full min-h-[42px] px-3.5 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="min-h-[44px] px-5 py-2 bg-[#171614] dark:bg-[#F4F1EA] text-[#FAF9F6] dark:text-[#111110] text-sm font-medium rounded-xl hover:opacity-90 cursor-pointer disabled:opacity-50"
                >
                  Save Profile & Contact
                </button>
              </form>

              {/* Change Password */}
              <form
                onSubmit={handleChangePassword}
                className="space-y-4 pt-5 border-t border-[#F2EFE9] dark:border-[#2E2B27]"
              >
                <div className="flex items-center justify-between gap-2 text-sm font-medium text-[#171614] dark:text-[#F4F1EA]">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4" />
                    <span>Change Password</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowChangePasswords((v) => !v)}
                    className="text-xs font-medium text-[#635E56] dark:text-[#A39D93] hover:text-[#171614] dark:hover:text-[#F4F1EA] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {showChangePasswords ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        Hide
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        Show
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type={showChangePasswords ? "text" : "password"}
                    name="current-password"
                    autoComplete="current-password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Current password"
                    aria-label="Current password"
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                  />
                  <input
                    type={showChangePasswords ? "text" : "password"}
                    name="new-password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (8+)"
                    aria-label="New password"
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                  />
                  <input
                    type={showChangePasswords ? "text" : "password"}
                    name="confirm-password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm password"
                    aria-label="Confirm new password"
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAF9F6] dark:bg-[#111110] border border-[#E6E2DA] dark:border-[#2E2B27] rounded-xl text-sm text-[#171614] dark:text-[#F4F1EA]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="min-h-[44px] px-5 py-2 bg-[#F2EFE9] dark:bg-[#262421] hover:bg-[#E6E2DA] dark:hover:bg-[#322F2B] text-[#171614] dark:text-[#F4F1EA] text-sm font-medium rounded-xl cursor-pointer disabled:opacity-50"
                  >
                    Update Password
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="min-h-[44px] px-4 py-2 text-sm font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
