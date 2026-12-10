import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import type { Actions } from "../../server/src/actions";
import { api } from "./api";

const FIELDS = actionFields<typeof Actions>();
const TOKEN_KEY = "backend-login-token";

const AVATAR_COLORS: { key: string; label: string; gradient: string }[] = [
  { key: "violet", label: "Violet", gradient: "linear-gradient(135deg,#7c3aed 0%,#db2777 100%)" },
  { key: "cyan", label: "Cyan", gradient: "linear-gradient(135deg,#0891b2 0%,#22d3ee 100%)" },
  { key: "pink", label: "Pink", gradient: "linear-gradient(135deg,#db2777 0%,#f472b6 100%)" },
  { key: "amber", label: "Amber", gradient: "linear-gradient(135deg,#d97706 0%,#fbbf24 100%)" },
  { key: "emerald", label: "Emerald", gradient: "linear-gradient(135deg,#059669 0%,#34d399 100%)" },
  { key: "blue", label: "Blue", gradient: "linear-gradient(135deg,#2563eb 0%,#60a5fa 100%)" },
  { key: "rose", label: "Rose", gradient: "linear-gradient(135deg,#e11d48 0%,#fb7185 100%)" },
  { key: "slate", label: "Slate", gradient: "linear-gradient(135deg,#334155 0%,#94a3b8 100%)" },
];

const COVER_STYLES: { key: string; label: string; gradient: string }[] = [
  { key: "aurora", label: "Aurora", gradient: "linear-gradient(100deg,#7c3aed 0%,#ec4899 50%,#06b6d4 100%)" },
  { key: "sunset", label: "Sunset", gradient: "linear-gradient(100deg,#f97316 0%,#ec4899 55%,#7c3aed 100%)" },
  { key: "ocean", label: "Ocean", gradient: "linear-gradient(100deg,#0369a1 0%,#06b6d4 55%,#34d399 100%)" },
  { key: "forest", label: "Forest", gradient: "linear-gradient(100deg,#14532d 0%,#059669 55%,#a3e635 100%)" },
  { key: "mono", label: "Mono", gradient: "linear-gradient(100deg,#0f172a 0%,#475569 55%,#94a3b8 100%)" },
];

const EMOJI_OPTIONS = ["", "😀", "🚀", "🎨", "🎵", "💻", "🌟", "🔥", "🐱", "🦊", "🌈", "⚡", "🎮", "📚", "🏀"];

function avatarGradient(key: string): string {
  return AVATAR_COLORS.find((c) => c.key === key)?.gradient ?? "linear-gradient(135deg,#7c3aed 0%,#db2777 100%)";
}
function coverGradient(key: string): string {
  return COVER_STYLES.find((c) => c.key === key)?.gradient ?? "linear-gradient(100deg,#7c3aed 0%,#ec4899 50%,#06b6d4 100%)";
}
function websiteHref(site: string): string {
  if (!site) return "";
  return /^https?:\/\//i.test(site) ? site : `https://${site}`;
}

function getToken(): string {
  try { return localStorage.getItem(TOKEN_KEY) ?? ""; } catch { return ""; }
}
function setToken(t: string) {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* ignore */ }
}

export function App() {
  const queryClient = useQueryClient();
  const [token, setTokenState] = useState<string>(() => getToken());
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState("");
  const [justCreated, setJustCreated] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const verified = ageConfirmed && termsAccepted;

  const current = useQuery({
    queryKey: ["currentUser", token],
    queryFn: () => api.getCurrentUser({ token }),
    enabled: !!token,
  });

  const accounts = useQuery({
    queryKey: ["accounts", token],
    queryFn: () => api.listAccounts({ token, limit: 100 }),
    enabled: !!token,
  });

  const storage = useQuery({
    queryKey: ["storageInfo"],
    queryFn: () => api.getStorageInfo({}),
  });

  const user = current.data?.user ?? null;
  const isLoggedIn = !!token && !!user;

  const profileQuery = useQuery({
    queryKey: ["profile", token],
    queryFn: () => api.getProfile({ token }),
    enabled: !!token && !!user,
  });
  const profile = profileQuery.data?.profile ?? null;

  const [editingProfile, setEditingProfile] = useState(false);
  const [pDisplayName, setPDisplayName] = useState("");
  const [pBio, setPBio] = useState("");
  const [pLocation, setPLocation] = useState("");
  const [pWebsite, setPWebsite] = useState("");
  const [pAvatarColor, setPAvatarColor] = useState("violet");
  const [pAvatarEmoji, setPAvatarEmoji] = useState("");
  const [pCoverStyle, setPCoverStyle] = useState("aurora");
  const [profileError, setProfileError] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);

  function startEditingProfile() {
    if (!profile) return;
    setPDisplayName(profile.displayName);
    setPBio(profile.bio);
    setPLocation(profile.location);
    setPWebsite(profile.website);
    setPAvatarColor(profile.avatarColor || "violet");
    setPAvatarEmoji(profile.avatarEmoji);
    setPCoverStyle(profile.coverStyle || "aurora");
    setProfileError("");
    setProfileSaved(false);
    setEditingProfile(true);
  }

  const saveProfileMut = useMutation({
    mutationFn: async () => await api.updateProfile({
      token,
      displayName: pDisplayName,
      bio: pBio,
      location: pLocation,
      website: pWebsite,
      avatarColor: pAvatarColor as "violet" | "cyan" | "pink" | "amber" | "emerald" | "blue" | "rose" | "slate",
      avatarEmoji: pAvatarEmoji,
      coverStyle: pCoverStyle as "aurora" | "sunset" | "ocean" | "forest" | "mono",
    }),
    onSuccess: () => {
      setEditingProfile(false);
      setProfileSaved(true);
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
    onError: (e) => setProfileError(e instanceof Error ? e.message : "Could not save your profile. Try again."),
  });

  const signUpMut = useMutation({
    mutationFn: async (vars: { email: string; password: string }) => await api.signUp(vars),
    onSuccess: (data) => {
      setToken(data.token);
      setTokenState(data.token);
      setJustCreated(true);
      setFormError("");
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
      queryClient.invalidateQueries({ queryKey: ["storageInfo"] });
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Sign up failed. Try again."),
  });

  const logInMut = useMutation({
    mutationFn: async (vars: { email: string; password: string }) => await api.logIn(vars),
    onSuccess: (data) => {
      setToken(data.token);
      setTokenState(data.token);
      setJustCreated(false);
      setFormError("");
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
      queryClient.invalidateQueries({ queryKey: ["storageInfo"] });
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Login failed. Check your email and password."),
  });

  const logOutMut = useMutation({
    mutationFn: async (t: string) => await api.logOut({ token: t }),
    onSuccess: () => {
      setToken("");
      setTokenState("");
      setEmail("");
      setPassword("");
      setAgeConfirmed(false);
      setTermsAccepted(false);
      setShowTerms(false);
      setJustCreated(false);
      setEditingProfile(false);
      setProfileSaved(false);
      setFormOpen(false);
      setMode("login");
      queryClient.removeQueries({ queryKey: ["accounts"] });
      queryClient.removeQueries({ queryKey: ["profile"] });
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
      queryClient.invalidateQueries({ queryKey: ["storageInfo"] });
    },
    onError: () => {
      setToken("");
      setTokenState("");
    },
  });

  const pending = signUpMut.isPending || logInMut.isPending;
  const initial = user?.email?.trim()?.[0]?.toUpperCase() ?? "U";

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!verified) { setFormError("Confirm you are 18 or older and agree to the Terms & Conditions to unlock the button."); return; }
    if (!email.trim()) { setFormError("Enter your email."); return; }
    if (mode === "signup" && password.length < 8) { setFormError("Password needs at least 8 characters."); return; }
    if (mode === "login" && !password) { setFormError("Enter your password."); return; }
    if (mode === "signup") signUpMut.mutate({ email: email.trim(), password });
    else logInMut.mutate({ email: email.trim(), password });
  }

  return (
    <div className="relative min-h-screen text-[var(--text)]" style={{ background: "transparent" }}>
      <SafeAreaTopScrim backgroundColor="transparent" />

      <main className="relative mx-auto w-full max-w-[480px] px-4 pb-12 pt-8 sm:px-5 sm:pt-14">
        {!isLoggedIn ? (
          <section className="relative" aria-label="Login">
            {formOpen && (
              <button
                type="button"
                onClick={() => { setFormOpen(false); setFormError(""); }}
                aria-label="Close the form and go back to the buttons"
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)] transition hover:bg-[var(--surface2)] hover:text-[var(--text)]"
                style={{ minHeight: 36 }}
              >
                <X className="h-[18px] w-[18px]" aria-hidden />
              </button>
            )}
            {formOpen && (
              <div className="flex flex-col items-center text-center">
                <h1 className="font-display text-[26px] font-extrabold leading-[1.12] text-[var(--text-strong)]">
                  {mode === "login" ? "Welcome back" : "Create your account"}
                </h1>
                <p className="mt-1.5 max-w-[300px] text-[14.5px] leading-relaxed text-[var(--dim)]">
                  {mode === "login"
                    ? "Enter your email and password, verify you're 18+ and agree to the terms, and the Log in button unlocks."
                    : "Pick an email and a password with 8 or more characters, then verify you're 18+ and agree to the terms to unlock Create account."}
                </p>
              </div>
            )}

            {!formOpen ? (
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => { setMode("login"); setFormError(""); setFormOpen(true); }}
                  aria-expanded={formOpen}
                  className="flex flex-1 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-transparent px-5 py-4 text-[16px] font-extrabold text-[var(--text-strong)] transition hover:bg-[var(--surface2)] active:scale-[0.98]"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => { setMode("signup"); setFormError(""); setFormOpen(true); }}
                  aria-expanded={formOpen}
                  className="flex flex-1 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-transparent px-5 py-4 text-[16px] font-extrabold text-[var(--text-strong)] transition hover:bg-[var(--surface2)] active:scale-[0.98]"
                >
                  Sign up
                </button>
              </div>
            ) : (
            <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="email" className="block text-[13.5px] font-bold text-[var(--text-strong)]">Email</label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[var(--dim2)]" aria-hidden />
                  <input
                    id="email"
                    {...FIELDS.signUp.email}
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-3 pl-11 pr-3.5 text-[var(--text)] shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] outline-none transition placeholder:text-[var(--dim2)] focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-soft)]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-[13.5px] font-bold text-[var(--text-strong)]">
                  Password
                  {mode === "signup" && <span className="ml-1.5 font-semibold text-[var(--dim)]">· 8+ characters</span>}
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[var(--dim2)]" aria-hidden />
                  <input
                    id="password"
                    {...FIELDS.signUp.password}
                    type={showPassword ? "text" : "password"}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-3 pl-11 pr-11 text-[var(--text)] shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] outline-none transition placeholder:text-[var(--dim2)] focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-soft)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--dim)] transition hover:bg-[var(--surface2)] hover:text-[var(--text)]"
                    style={{ minHeight: 36 }}
                  >
                    {showPassword ? <EyeOff className="h-[18px] w-[18px]" aria-hidden /> : <Eye className="h-[18px] w-[18px]" aria-hidden />}
                  </button>
                </div>
              </div>

              {/* 18+ and Terms gate — unlocks the submit button */}
              <fieldset className="rounded-2xl border border-[var(--border)] bg-[var(--surface2)]/60 px-4 py-3.5">
                <legend className="sr-only">Age and terms verification</legend>
                <label htmlFor="age-confirm" className="flex cursor-pointer items-start gap-3">
                  <input
                    id="age-confirm"
                    type="checkbox"
                    checked={ageConfirmed}
                    onChange={(e) => setAgeConfirmed(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[var(--accent)]"
                  />
                  <span className="text-[14px] font-semibold leading-snug text-[var(--text)]">
                    I confirm I am 18 years or older.
                  </span>
                </label>
                <label htmlFor="terms-accept" className="mt-3 flex cursor-pointer items-start gap-3">
                  <input
                    id="terms-accept"
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[var(--accent)]"
                  />
                  <span className="text-[14px] font-semibold leading-snug text-[var(--text)]">
                    I agree to the{" "}
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); setShowTerms((v) => !v); }}
                      aria-expanded={showTerms}
                      className="font-bold text-[var(--accent-text)] underline decoration-[var(--accent)]/40 underline-offset-4 transition hover:decoration-[var(--accent)]"
                      style={{ minHeight: 24 }}
                    >
                      Terms &amp; Conditions
                    </button>
                  </span>
                </label>

                {showTerms && (
                  <div className="mt-3 max-h-44 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 text-[13px] leading-relaxed text-[var(--dim)]">
                    <p className="font-bold text-[var(--text-strong)]">Terms &amp; Conditions</p>
                    <ul className="mt-1.5 list-disc space-y-1.5 pl-4">
                      <li>You must be 18 years or older to create an account or log in.</li>
                      <li>One account per person. Keep your password private — you are responsible for activity on your account.</li>
                      <li>Your email and profile are stored only in this space's own backend database. Passwords are stored hashed, never in plain text, and are never sent to any outside email or service.</li>
                      <li>Your profile is yours alone: only your own login can view or change it.</li>
                      <li>Do not use this login to access anyone else's account or data.</li>
                      <li>These terms can change; continuing to log in means you accept the current version.</li>
                    </ul>
                  </div>
                )}

                <p className={`mt-3 flex items-center gap-1.5 text-[12.5px] font-bold ${verified ? "text-[var(--accent-text)]" : "text-[var(--dim)]"}`} aria-live="polite">
                  {verified ? (
                    <><CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden /> Verified — the {mode === "signup" ? "Create account" : "Log in"} button is unlocked.</>
                  ) : (
                    <><Lock className="h-4 w-4 shrink-0" aria-hidden /> Check both boxes to unlock the {mode === "signup" ? "Create account" : "Log in"} button.</>
                  )}
                </p>
              </fieldset>

              {formError && (
                <p role="alert" className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-3 text-[14px] font-medium leading-snug text-[var(--danger-text)]">
                  {formError}
                </p>
              )}

              <div className="flex gap-2.5">
                <button
                  type="submit"
                  disabled={pending || !verified}
                  aria-disabled={pending || !verified}
                  title={verified ? undefined : "Confirm you are 18 or older and agree to the Terms & Conditions to unlock"}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-4 text-[16px] font-extrabold tracking-[0.01em] transition active:scale-[0.98] ${verified ? "bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]" : "cursor-not-allowed bg-[var(--surface3)] text-[var(--dim2)] shadow-none"}`}
                >
                  {pending ? (
                    <>
                      <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden />
                      {mode === "signup" ? "Creating account…" : "Signing in…"}
                    </>
                  ) : verified ? (
                    <>
                      {mode === "signup" ? "Create account" : "Log in"}
                      <ArrowRight className="h-[18px] w-[18px]" aria-hidden />
                    </>
                  ) : (
                    <>
                      <Lock className="h-[18px] w-[18px]" aria-hidden />
                      {mode === "signup" ? "Create account" : "Log in"}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => { setMode(mode === "login" ? "signup" : "login"); setFormError(""); }}
                  className="flex shrink-0 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-transparent px-5 py-4 text-[16px] font-extrabold text-[var(--text-strong)] transition hover:bg-[var(--surface2)] active:scale-[0.98]"
                >
                  {mode === "login" ? "Sign up" : "Log in"}
                </button>
              </div>
              <p className="pt-0.5 text-center text-[13px] font-medium text-[var(--dim)]">
                {mode === "login" ? "No account yet? Tap Sign up to open the sign up form." : "Already have an account? Tap Log in to go back."}
              </p>
            </form>
            )}

            {token && current.isPending && (
              <p className="mt-4 flex items-center justify-center gap-2 text-center text-[13.5px] font-medium text-[var(--dim)]">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Checking your session…
              </p>
            )}
            {token && !current.isPending && !user && (
              <p className="mt-4 rounded-xl bg-[var(--surface2)] px-3.5 py-3 text-center text-[13.5px] leading-relaxed text-[var(--dim)]">
                Your last session ended. Log in again above.
              </p>
            )}

            <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-[var(--border)] pt-5 text-[12.5px] font-medium text-[var(--dim2)]">
              <ShieldCheck className="h-4 w-4 text-[var(--accent)]" aria-hidden />
              Passwords are hashed — never stored in plain text.
            </div>
          </section>
        ) : (
          <section className="relative" aria-label="Logged in">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-[64px] w-[64px] items-center justify-center rounded-full text-[24px] font-extrabold text-white" style={{ background: profile ? avatarGradient(profile.avatarColor) : "var(--accent)" }}>
                {profile?.avatarEmoji ? profile.avatarEmoji : (profile?.displayName.trim()?.[0]?.toUpperCase() ?? initial)}
              </div>
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[12.5px] font-bold text-[var(--accent-text)]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Signed in
              </div>
              <h1 className="mt-3 max-w-full break-words text-[20px] font-extrabold leading-snug text-[var(--text-strong)]">{profile?.displayName.trim() ? profile.displayName : user.email}</h1>
              <p className="mt-1 max-w-full break-all text-[13.5px] font-medium text-[var(--dim)]">
                {profile?.displayName.trim() ? `${user.email} · ` : ""}Account #{user.id} · Joined {new Date(user.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </p>
            </div>

            {justCreated && (
              <p className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--accent-soft)] px-4 py-3 text-center text-[14px] font-medium leading-relaxed text-[var(--accent-text)]">
                Account created and saved in the backend database below. You are logged in — scroll down to set up your own custom profile.
              </p>
            )}

            <button
              type="button"
              onClick={() => logOutMut.mutate(token)}
              disabled={logOutMut.isPending}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] py-3.5 text-[15px] font-bold text-[var(--text-strong)] transition hover:bg-[var(--surface2)] disabled:opacity-60"
            >
              {logOutMut.isPending ? (
                <><Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden /> Logging out…</>
              ) : (
                <><LogOut className="h-[18px] w-[18px]" aria-hidden /> Log out</>
              )}
            </button>
          </section>
        )}

        {/* Custom profile */}
        <section className="relative mt-10" aria-label="Your custom profile">
          {!isLoggedIn ? (
            <div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  <Sparkles className="h-5 w-5" aria-hidden />
                </span>
                <h2 className="font-display text-[17px] font-extrabold text-[var(--text-strong)]">Your own custom profile</h2>
              </div>
              <p className="mt-3 text-[14px] leading-relaxed text-[var(--dim)]">
                Every account gets its own profile — a display name, bio, location, website, avatar color and emoji, and a cover style. Log in or sign up above and yours appears here, saved to your account only. Nobody else can see or change it.
              </p>
            </div>
          ) : profileQuery.isPending || !profile ? (
            <p className="flex items-center gap-2 p-6 text-[14px] font-medium text-[var(--dim)] sm:p-7">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading your profile…
            </p>
          ) : (
            <>
              {/* Cover */}
              <div aria-hidden className="h-24 w-full sm:h-28" style={{ background: coverGradient(editingProfile ? pCoverStyle : profile.coverStyle) }} />
              <div className="px-6 pb-6 sm:px-7 sm:pb-7">
                <div className="-mt-10 flex items-end justify-between gap-3">
                  <div
                    className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-full text-[30px] font-extrabold text-white shadow-[var(--shadow-button)] ring-4 ring-[var(--surface)]"
                    style={{ background: avatarGradient(editingProfile ? pAvatarColor : profile.avatarColor) }}
                    aria-hidden
                  >
                    {(editingProfile ? pAvatarEmoji : profile.avatarEmoji)
                      ? (editingProfile ? pAvatarEmoji : profile.avatarEmoji)
                      : ((editingProfile ? pDisplayName : profile.displayName).trim()?.[0]?.toUpperCase() ?? profile.email.trim()[0]?.toUpperCase() ?? "U")}
                  </div>
                  {!editingProfile && (
                    <button
                      type="button"
                      onClick={startEditingProfile}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-4 text-[13.5px] font-bold text-[var(--text-strong)] transition hover:bg-[var(--surface2)]"
                      style={{ minHeight: 40 }}
                    >
                      <Pencil className="h-4 w-4" aria-hidden /> Edit profile
                    </button>
                  )}
                </div>

                {!editingProfile ? (
                  <div className="mt-3">
                    <h2 className="font-display break-words text-[22px] font-extrabold leading-tight text-[var(--text-strong)]">
                      {profile.displayName.trim() || profile.email.split("@")[0]}
                    </h2>
                    <p className="mt-0.5 break-all text-[13.5px] font-medium text-[var(--dim)]">{profile.email}</p>
                    {profile.bio ? (
                      <p className="mt-3 whitespace-pre-wrap text-[14.5px] leading-relaxed text-[var(--text)]">{profile.bio}</p>
                    ) : (
                      <p className="mt-3 text-[14.5px] leading-relaxed text-[var(--dim2)]">No bio yet — tap Edit profile to add one.</p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[13.5px] font-medium text-[var(--dim)]">
                      {profile.location && (
                        <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-[var(--accent)]" aria-hidden />{profile.location}</span>
                      )}
                      {profile.website && (
                        <a href={websiteHref(profile.website)} target="_blank" rel="noreferrer" className="inline-flex min-h-[24px] items-center gap-1.5 font-bold text-[var(--accent-text)] underline decoration-[var(--accent)]/40 underline-offset-4 hover:decoration-[var(--accent)]">
                          <Globe className="h-4 w-4" aria-hidden />{profile.website}
                        </a>
                      )}
                      <span>Joined {new Date(profile.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                    </div>
                    {profileSaved && (
                      <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1.5 text-[13px] font-bold text-[var(--accent-text)]">
                        <CheckCircle2 className="h-4 w-4" aria-hidden /> Profile saved — this is your profile only.
                      </p>
                    )}
                  </div>
                ) : (
                  <form
                    className="mt-4 space-y-4"
                    onSubmit={(e) => { e.preventDefault(); setProfileError(""); saveProfileMut.mutate(); }}
                  >
                    <div>
                      <label htmlFor="p-display-name" className="block text-[13.5px] font-bold text-[var(--text-strong)]">Display name</label>
                      <input
                        id="p-display-name"
                        {...FIELDS.updateProfile.displayName}
                        type="text"
                        placeholder="What should your profile call you?"
                        value={pDisplayName}
                        onChange={(e) => setPDisplayName(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 text-[var(--text)] outline-none transition placeholder:text-[var(--dim2)] focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-soft)]"
                      />
                    </div>

                    <div>
                      <label htmlFor="p-bio" className="block text-[13.5px] font-bold text-[var(--text-strong)]">
                        Bio <span className="ml-1 font-semibold text-[var(--dim)]">{pBio.length}/320</span>
                      </label>
                      <textarea
                        id="p-bio"
                        {...FIELDS.updateProfile.bio}
                        rows={3}
                        placeholder="A line or two about you…"
                        value={pBio}
                        onChange={(e) => setPBio(e.target.value)}
                        className="mt-1.5 w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 text-[var(--text)] outline-none transition placeholder:text-[var(--dim2)] focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-soft)]"
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="p-location" className="block text-[13.5px] font-bold text-[var(--text-strong)]">Location</label>
                        <input
                          id="p-location"
                          {...FIELDS.updateProfile.location}
                          type="text"
                          placeholder="City, State"
                          value={pLocation}
                          onChange={(e) => setPLocation(e.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 text-[var(--text)] outline-none transition placeholder:text-[var(--dim2)] focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-soft)]"
                        />
                      </div>
                      <div>
                        <label htmlFor="p-website" className="block text-[13.5px] font-bold text-[var(--text-strong)]">Website</label>
                        <input
                          id="p-website"
                          {...FIELDS.updateProfile.website}
                          type="text"
                          placeholder="yoursite.com"
                          value={pWebsite}
                          onChange={(e) => setPWebsite(e.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 text-[var(--text)] outline-none transition placeholder:text-[var(--dim2)] focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-soft)]"
                        />
                      </div>
                    </div>

                    <fieldset>
                      <legend className="text-[13.5px] font-bold text-[var(--text-strong)]">Avatar color</legend>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {AVATAR_COLORS.map((c) => (
                          <button
                            key={c.key}
                            type="button"
                            onClick={() => setPAvatarColor(c.key)}
                            aria-label={`Avatar color ${c.label}`}
                            aria-pressed={pAvatarColor === c.key}
                            className={`h-10 w-10 rounded-full transition ${pAvatarColor === c.key ? "ring-4 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface)]" : "ring-1 ring-black/10 hover:scale-105"}`}
                            style={{ background: c.gradient, minHeight: 40 }}
                          />
                        ))}
                      </div>
                    </fieldset>

                    <fieldset>
                      <legend className="text-[13.5px] font-bold text-[var(--text-strong)]">Avatar emoji <span className="ml-1 font-semibold text-[var(--dim)]">· replaces your initial</span></legend>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {EMOJI_OPTIONS.map((em) => (
                          <button
                            key={em || "none"}
                            type="button"
                            onClick={() => setPAvatarEmoji(em)}
                            aria-label={em ? `Avatar emoji ${em}` : "No emoji, use initial"}
                            aria-pressed={pAvatarEmoji === em}
                            className={`flex h-10 min-w-10 items-center justify-center rounded-xl px-2 text-[18px] transition ${pAvatarEmoji === em ? "bg-[var(--accent-soft)] ring-2 ring-[var(--accent)]" : "bg-[var(--surface2)] hover:bg-[var(--surface3)]"}`}
                            style={{ minHeight: 40 }}
                          >
                            {em || <span className="text-[12px] font-bold text-[var(--dim)]">ABC</span>}
                          </button>
                        ))}
                      </div>
                    </fieldset>

                    <fieldset>
                      <legend className="text-[13.5px] font-bold text-[var(--text-strong)]">Cover style</legend>
                      <div className="mt-2 grid grid-cols-5 gap-1.5">
                        {COVER_STYLES.map((c) => (
                          <button
                            key={c.key}
                            type="button"
                            onClick={() => setPCoverStyle(c.key)}
                            aria-label={`Cover style ${c.label}`}
                            aria-pressed={pCoverStyle === c.key}
                            className={`h-10 rounded-xl transition ${pCoverStyle === c.key ? "ring-4 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface)]" : "ring-1 ring-black/10 hover:scale-[1.03]"}`}
                            style={{ background: c.gradient, minHeight: 40 }}
                          />
                        ))}
                      </div>
                      <p className="mt-1.5 text-[12.5px] font-semibold text-[var(--dim)]">{COVER_STYLES.find((c) => c.key === pCoverStyle)?.label} cover — the banner above updates as you pick.</p>
                    </fieldset>

                    {profileError && (
                      <p role="alert" className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-3 text-[14px] font-medium leading-snug text-[var(--danger-text)]">{profileError}</p>
                    )}

                    <div className="flex gap-2.5 pt-1">
                      <button
                        type="submit"
                        disabled={saveProfileMut.isPending}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-3.5 text-[15px] font-extrabold text-white transition hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {saveProfileMut.isPending ? (
                          <><Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden /> Saving…</>
                        ) : (
                          <><Save className="h-[18px] w-[18px]" aria-hidden /> Save profile</>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setEditingProfile(false); setProfileError(""); }}
                        disabled={saveProfileMut.isPending}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-5 text-[15px] font-bold text-[var(--text-strong)] transition hover:bg-[var(--surface2)] disabled:opacity-60"
                      >
                        <X className="h-[18px] w-[18px]" aria-hidden /> Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </>
          )}
        </section>

        {/* Direct answers */}
        <section className="mt-10" aria-label="Where emails go">
          <h2 className="font-display text-[17px] font-extrabold text-[var(--text-strong)]">Where the emails go</h2>
          <p className="mt-1 text-[13.5px] text-[var(--dim)]">Straight answers about this login.</p>

          <div className="mt-5 space-y-5">
            <div className="flex gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface2)] text-[var(--dim)]">
                <UserRound className="h-5 w-5" aria-hidden />
              </div>
              <div className="min-w-0">
                <h3 className="text-[14.5px] font-bold leading-snug text-[var(--text-strong)]">Am I the one who collects the emails?</h3>
                <p className="mt-1 text-[14px] leading-relaxed text-[var(--dim)]">
                  No. I do not collect them. This backend collects them when someone signs up here. They are not sent to my email, not sent to Gmail, and not sent anywhere outside this space.
                </p>
              </div>
            </div>

            <div className="flex gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface2)] text-[var(--dim)]">
                <Database className="h-5 w-5" aria-hidden />
              </div>
              <div className="min-w-0">
                <h3 className="text-[14.5px] font-bold leading-snug text-[var(--text-strong)]">Where are they stored?</h3>
                <p className="mt-1 text-[14px] leading-relaxed text-[var(--dim)]">
                  In this space's own backend database — file{" "}
                  <span className="rounded-md bg-[var(--surface2)] px-1.5 py-0.5 font-mono text-[12.5px] font-semibold text-[var(--text-strong)]">app.db</span>, table{" "}
                  <span className="rounded-md bg-[var(--surface2)] px-1.5 py-0.5 font-mono text-[12.5px] font-semibold text-[var(--text-strong)]">users</span>{" "}
                  (email + hashed password) and table{" "}
                  <span className="rounded-md bg-[var(--surface2)] px-1.5 py-0.5 font-mono text-[12.5px] font-semibold text-[var(--text-strong)]">sessions</span>{" "}
                  for logins. Passwords are hashed, never stored in plain text. When you are logged in, you see only your own account below, read straight from that database — never anyone else's email. When you are logged out, only the total count shows.
                </p>
              </div>
            </div>

            <div className="flex gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface2)] text-[var(--dim)]">
                <Sparkles className="h-5 w-5" aria-hidden />
              </div>
              <div className="min-w-0">
                <h3 className="text-[14.5px] font-bold leading-snug text-[var(--text-strong)]">Does each user get their own profile?</h3>
                <p className="mt-1 text-[14px] leading-relaxed text-[var(--dim)]">
                  Yes. Every account has its own custom profile — display name, bio, location, website, avatar color and emoji, and cover style — saved on that user's own row in the same{" "}
                  <span className="rounded-md bg-[var(--surface2)] px-1.5 py-0.5 font-mono text-[12.5px] font-semibold text-[var(--text-strong)]">users</span>{" "}
                  table. A login can only read and change its own profile, never anyone else's.
                </p>
              </div>
            </div>

            <div className="flex gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface2)] text-[var(--dim)]">
                <Lock className="h-5 w-5" aria-hidden />
              </div>
              <div className="min-w-0">
                <h3 className="text-[14.5px] font-bold leading-snug text-[var(--text-strong)]">How does the Log in button work?</h3>
                <p className="mt-1 text-[14px] leading-relaxed text-[var(--dim)]">
                  The login form starts hidden. Tap the Log in button and the form appears; tap Sign up next to it and the sign up form appears instead. Inside the form, the submit button stays locked until you check both boxes: that you are 18 years or older, and that you agree to the Terms &amp; Conditions.
                </p>
              </div>
            </div>

            <div className="flex gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface2)] text-[var(--dim)]">
                <ShieldCheck className="h-5 w-5" aria-hidden />
              </div>
              <div className="min-w-0">
                <h3 className="text-[14.5px] font-bold leading-snug text-[var(--text-strong)]">Is the login / sign up by you?</h3>
                <p className="mt-1 text-[14px] leading-relaxed text-[var(--dim)]">
                  Yes — I built this login and sign up form because you ordered a backend login. I built the form and the backend. I do not create accounts for people myself — an account only exists when someone types an email and password above and hits Create Account.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-[var(--surface2)] px-2 py-3.5 text-center">
              <div className="text-[18px] font-extrabold leading-none text-[var(--text-strong)]">{storage.data?.totalAccounts ?? "—"}</div>
              <div className="mt-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--dim)]">Accounts</div>
            </div>
            <div className="rounded-2xl bg-[var(--surface2)] px-2 py-3.5 text-center">
              <div className="truncate text-[18px] font-extrabold leading-none text-[var(--text-strong)]">app.db</div>
              <div className="mt-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--dim)]">Database</div>
            </div>
            <div className="rounded-2xl bg-[var(--surface2)] px-2 py-3.5 text-center">
              <div className="text-[18px] font-extrabold leading-none text-[var(--text-strong)]">users</div>
              <div className="mt-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--dim)]">Table</div>
            </div>
          </div>
        </section>

        {/* Your account readout */}
        <section className="mt-10" aria-label="Your account in backend">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[17px] font-extrabold text-[var(--text-strong)]">Your account</h2>
              <p className="mt-0.5 text-[13.5px] text-[var(--dim)]">Read live from this backend</p>
            </div>
            <button
              type="button"
              onClick={() => { if (isLoggedIn) accounts.refetch(); storage.refetch(); }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[13px] font-bold text-[var(--accent-text)] transition hover:bg-[var(--surface2)]"
              aria-label="Refresh accounts list"
              style={{ minHeight: 38 }}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Refresh
            </button>
          </div>

          {!isLoggedIn ? (
            <div className="mt-5 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface2)]/60 px-5 py-7 text-center">
              <p className="text-[15px] font-bold text-[var(--text-strong)]">
                {storage.data ? `${storage.data.totalAccounts} account${storage.data.totalAccounts === 1 ? "" : "s"} stored` : "Reading count…"}
              </p>
              <p className="mx-auto mt-1.5 max-w-[320px] text-[13.5px] leading-relaxed text-[var(--dim)]">
                Log in to see your own account. No one can see anyone else's email here — each login only ever returns its own account.
              </p>
            </div>
          ) : accounts.isPending ? (
            <p className="mt-5 flex items-center gap-2 text-[14px] font-medium text-[var(--dim)]">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Reading database…
            </p>
          ) : accounts.isError ? (
            <p className="mt-5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-3 text-[14px] font-medium text-[var(--danger-text)]">
              Could not read the database. Tap Refresh to try again.
            </p>
          ) : !accounts.data || accounts.data.accounts.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface2)]/60 px-5 py-7 text-center">
              <p className="text-[15px] font-bold text-[var(--text-strong)]">No account found for this session</p>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--dim)]">Sign up and your own account will appear here, straight from the backend.</p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-[var(--border)]">
              {accounts.data.accounts.map((a) => (
                <li key={a.id} className="flex items-center gap-3.5 py-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[15px] font-extrabold text-[var(--accent-text)]">
                    {a.email.trim()[0]?.toUpperCase() ?? "U"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold text-[var(--text-strong)]">{a.email}</span>
                    <span className="block text-[12.5px] font-medium text-[var(--dim)]">ID #{a.id} · users table</span>
                  </span>
                  <span className="shrink-0 text-[12.5px] font-semibold text-[var(--dim)]">
                    {new Date(a.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="mt-6 text-center text-[12.5px] font-medium leading-relaxed text-[var(--dim2)]">
          Backend database: app.db · users + sessions · Login plus your own custom profile
        </p>
      </main>
    </div>
  );
}
