import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { eq } from "drizzle-orm";
import * as schema from "./schema";

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function makeSalt(): string {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return bytesToHex(arr);
}

function makeToken(): string {
  const arr = new Uint8Array(32);
  crypto.getRandomValues(arr);
  return bytesToHex(arr);
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  let data: ArrayBuffer = enc.encode(salt + ":" + password).buffer as ArrayBuffer;
  for (let i = 0; i < 5000; i++) {
    data = await crypto.subtle.digest("SHA-256", data);
  }
  return bytesToHex(new Uint8Array(data));
}

async function verifyPassword(password: string, salt: string, expectedHex: string): Promise<boolean> {
  const hash = await hashPassword(password, salt);
  if (hash.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  return diff === 0;
}

const AVATAR_COLORS = ["violet", "cyan", "pink", "amber", "emerald", "blue", "rose", "slate"] as const;
const COVER_STYLES = ["aurora", "sunset", "ocean", "forest", "mono"] as const;

const userShape = z.object({
  id: z.number(),
  email: z.string(),
  created_at: z.string(),
});

const profileShape = z.object({
  id: z.number(),
  email: z.string(),
  created_at: z.string(),
  displayName: z.string(),
  bio: z.string(),
  location: z.string(),
  website: z.string(),
  avatarColor: z.string(),
  avatarEmoji: z.string(),
  coverStyle: z.string(),
  profileUpdatedAt: z.string().nullable(),
});

const authResponse = z.object({
  token: z.string(),
  user: userShape,
});

type UserRow = typeof schema.users.$inferSelect;

function toUser(u: UserRow): z.infer<typeof userShape> {
  return { id: u.id, email: u.email, created_at: u.createdAt.toISOString() };
}

function toProfile(u: UserRow): z.infer<typeof profileShape> {
  return {
    id: u.id,
    email: u.email,
    created_at: u.createdAt.toISOString(),
    displayName: u.displayName ?? "",
    bio: u.bio ?? "",
    location: u.location ?? "",
    website: u.website ?? "",
    avatarColor: u.avatarColor ?? "violet",
    avatarEmoji: u.avatarEmoji ?? "",
    coverStyle: u.coverStyle ?? "aurora",
    profileUpdatedAt: u.profileUpdatedAt ? u.profileUpdatedAt.toISOString() : null,
  };
}

async function requireUser(ctx: Ctx, token: string): Promise<UserRow> {
  const db = ctx.db<typeof schema>();
  const sess = await db.select().from(schema.sessions).where(eq(schema.sessions.token, token)).limit(1);
  const s = sess[0];
  if (!s) throw new Error("You must be logged in.");
  if (s.expiresAt.getTime() < Date.now()) {
    await db.delete(schema.sessions).where(eq(schema.sessions.token, token));
    throw new Error("Session expired. Log in again.");
  }
  const rows = await db.select().from(schema.users).where(eq(schema.users.id, s.userId)).limit(1);
  const u = rows[0];
  if (!u) throw new Error("Account not found.");
  return u;
}

async function findUserByToken(ctx: Ctx, token: string): Promise<UserRow | null> {
  if (!token) return null;
  const db = ctx.db<typeof schema>();
  const sess = await db.select().from(schema.sessions).where(eq(schema.sessions.token, token)).limit(1);
  const s = sess[0];
  if (!s) return null;
  if (s.expiresAt.getTime() < Date.now()) {
    await db.delete(schema.sessions).where(eq(schema.sessions.token, token));
    return null;
  }
  const rows = await db.select().from(schema.users).where(eq(schema.users.id, s.userId)).limit(1);
  return rows[0] ?? null;
}

export const Actions = {
  signUp: defineAction({
    description: "Creates a new account with email and password and returns a session token.",
    request: z.object({
      email: z.string().trim().toLowerCase().email().max(254),
      password: z.string().min(8).max(128),
    }),
    response: authResponse,
    async handler(ctx, args): Promise<z.infer<typeof authResponse>> {
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.users).where(eq(schema.users.email, args.email)).limit(1);
      if (existing.length > 0) {
        throw new Error("An account with that email already exists. Try logging in instead.");
      }
      const salt = makeSalt();
      const hash = await hashPassword(args.password, salt);
      const inserted = await db
        .insert(schema.users)
        .values({ email: args.email, passwordHash: hash, passwordSalt: salt })
        .returning();
      const user = inserted[0];
      if (!user) throw new Error("Could not create account. Try again.");
      const token = makeToken();
      const expires = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30);
      await db.insert(schema.sessions).values({ token, userId: user.id, expiresAt: expires });
      ctx.invalidateQueries();
      return { token, user: toUser(user) };
    },
  }),

  logIn: defineAction({
    description: "Logs in with email and password and returns a session token.",
    request: z.object({
      email: z.string().trim().toLowerCase().email().max(254),
      password: z.string().min(1).max(128),
    }),
    response: authResponse,
    async handler(ctx, args): Promise<z.infer<typeof authResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.users).where(eq(schema.users.email, args.email)).limit(1);
      const user = rows[0];
      if (!user) throw new Error("No account found for that email.");
      const ok = await verifyPassword(args.password, user.passwordSalt, user.passwordHash);
      if (!ok) throw new Error("Incorrect password.");
      const token = makeToken();
      const expires = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30);
      await db.insert(schema.sessions).values({ token, userId: user.id, expiresAt: expires });
      ctx.invalidateQueries();
      return { token, user: toUser(user) };
    },
  }),

  logOut: defineAction({
    description: "Logs out by deleting the session token.",
    request: z.object({ token: z.string().min(1) }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.sessions).where(eq(schema.sessions.token, args.token));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getCurrentUser: defineAction({
    description: "Returns the currently logged-in user for a session token, or null if not logged in.",
    request: z.object({ token: z.string() }),
    response: z.object({ user: userShape.nullable() }),
    async handler(ctx, args) {
      const u = await findUserByToken(ctx, args.token);
      if (!u) return { user: null };
      return { user: toUser(u) };
    },
  }),

  getProfile: defineAction({
    description: "Returns the signed-in user's own custom profile.",
    request: z.object({ token: z.string().min(1) }),
    response: z.object({ profile: profileShape }),
    async handler(ctx, args) {
      const u = await requireUser(ctx, args.token);
      return { profile: toProfile(u) };
    },
  }),

  updateProfile: defineAction({
    description: "Updates the signed-in user's own custom profile. Only their own profile can be changed.",
    request: z.object({
      token: z.string().min(1),
      displayName: z.string().trim().max(60),
      bio: z.string().trim().max(320),
      location: z.string().trim().max(100),
      website: z.string().trim().max(200),
      avatarColor: z.enum(AVATAR_COLORS),
      avatarEmoji: z.string().trim().max(8),
      coverStyle: z.enum(COVER_STYLES),
    }),
    response: z.object({ profile: profileShape }),
    async handler(ctx, args) {
      const u = await requireUser(ctx, args.token);
      // Basic website sanity: if provided and missing scheme, keep as typed — display only.
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const updated = await db
        .update(schema.users)
        .set({
          displayName: args.displayName,
          bio: args.bio,
          location: args.location,
          website: args.website,
          avatarColor: args.avatarColor,
          avatarEmoji: args.avatarEmoji,
          coverStyle: args.coverStyle,
          profileUpdatedAt: now,
        })
        .where(eq(schema.users.id, u.id))
        .returning();
      const row = updated[0];
      if (!row) throw new Error("Could not save profile. Try again.");
      ctx.invalidateQueries();
      return { profile: toProfile(row) };
    },
  }),

  listAccounts: defineAction({
    description: "Returns only the signed-in user's own account plus the total account count. Never returns other users' emails.",
    request: z.object({
      token: z.string().min(1),
      limit: z.number().int().positive().max(200).default(100),
    }),
    response: z.object({
      accounts: z.array(userShape),
      total: z.number(),
    }),
    async handler(ctx, args) {
      const u = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const all = await db.select({ id: schema.users.id }).from(schema.users);
      return {
        accounts: [toUser(u)],
        total: all.length,
      };
    },
  }),

  getStorageInfo: defineAction({
    description: "Returns where accounts are stored and how many exist.",
    request: z.object({}),
    response: z.object({
      database: z.string(),
      usersTable: z.string(),
      sessionsTable: z.string(),
      totalAccounts: z.number(),
      collectedBy: z.string(),
      goesToEmail: z.boolean(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const all = await db.select({ id: schema.users.id }).from(schema.users);
      return {
        database: "app.db — this space's own backend database",
        usersTable: "users",
        sessionsTable: "sessions",
        totalAccounts: all.length,
        collectedBy: "This backend space only. Not sent to Gmail or any outside email.",
        goesToEmail: false,
      };
    },
  }),
} satisfies ActionsModule;
