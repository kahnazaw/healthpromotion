import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { one, q } from "./db";
import { AppError } from "./rpc";
import type { User } from "./types";

const COOKIE = "session";
const SESSION_DAYS = 30;
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, 32, SCRYPT, (err, key) => (err ? reject(err) : resolve(key))),
  );

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt)).toString("hex")}`;
}

async function verifyPassword(password: string, stored: string) {
  const [salt, key] = stored.split(":").map((part) => Buffer.from(part, "hex"));
  return timingSafeEqual(await derive(password, salt), key);
}

export const sameSecret = (a: string, b: string) =>
  timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));

/** Refuses requests that another website makes in the user's browser. */
export function checkOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(req.url).host) throw new AppError("طلب غير مسموح", 403);
}

const cookie = (value: string, maxAge: number, secure: boolean) =>
  `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;

const readToken = (req: Request) =>
  req.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`))?.[1];

const isSecure = (req: Request) => new URL(req.url).protocol === "https:";

export async function currentUser(req: Request): Promise<User | null> {
  const token = readToken(req);
  if (!token) return null;
  return one<User>(
    `SELECT u."_id", u.name, u.email FROM sessions s JOIN users u ON u."_id" = s."userId"
     WHERE s."tokenHash" = $1 AND s."expiresAt" > $2`,
    [sha256(token), Date.now()],
  );
}

/** Creates a session and returns its cookie. Only a hash of the token is stored. */
async function startSession(req: Request, userId: string) {
  const token = randomBytes(32).toString("base64url");
  await q(`DELETE FROM sessions WHERE "expiresAt" < $1`, [Date.now()]);
  await q(`INSERT INTO sessions ("tokenHash", "userId", "expiresAt") VALUES ($1, $2, $3)`, [
    sha256(token), userId, Date.now() + SESSION_DAYS * 86_400_000,
  ]);
  return cookie(token, SESSION_DAYS * 86_400, isSecure(req));
}

export async function signUp(req: Request, input: { name: string; email: string; password: string }) {
  const user = await one<{ _id: string }>(
    `INSERT INTO users (name, email, "passwordHash") VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING RETURNING "_id"`,
    [input.name, input.email, await hashPassword(input.password)],
  );
  if (!user) throw new AppError("هذا البريد مسجّل مسبقاً، سجّل الدخول", 409);
  return startSession(req, user._id);
}

// Checked when the email is unknown, so that the reply takes equally long.
const DUMMY = `${"00".repeat(16)}:${"00".repeat(32)}`;

export async function signIn(req: Request, input: { email: string; password: string }) {
  const user = await one<{ _id: string; passwordHash: string }>(
    `SELECT "_id", "passwordHash" FROM users WHERE email = $1`, [input.email],
  );
  const ok = await verifyPassword(input.password, user?.passwordHash ?? DUMMY);
  if (!user || !ok) throw new AppError("البريد أو كلمة المرور غير صحيحة", 401);
  return startSession(req, user._id);
}

/** Creates a one-time link token, which replaces any earlier one for this user. */
export async function createResetToken(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await q(
    `INSERT INTO "passwordResets" ("userId", "tokenHash", "expiresAt") VALUES ($1, $2, $3)
     ON CONFLICT ("userId") DO UPDATE SET "tokenHash" = $2, "expiresAt" = $3`,
    [userId, sha256(token), Date.now() + 86_400_000]);
  return token;
}

/** Sets the password and signs the user out everywhere else. */
async function changePassword(req: Request, userId: string, passwordHash: string) {
  await q(`UPDATE users SET "passwordHash" = $2 WHERE "_id" = $1`, [userId, passwordHash]);
  await q(`DELETE FROM sessions WHERE "userId" = $1`, [userId]);
  await q(`DELETE FROM "passwordResets" WHERE "userId" = $1`, [userId]);
  return startSession(req, userId);
}

export async function resetPassword(req: Request, input: { token: string; password: string }) {
  const passwordHash = await hashPassword(input.password);
  // Deleting the row is what uses up the link, so it works once even if opened twice together.
  const reset = await one<{ userId: string }>(
    `DELETE FROM "passwordResets" WHERE "tokenHash" = $1 AND "expiresAt" > $2 RETURNING "userId"`,
    [sha256(input.token), Date.now()]);
  if (!reset) throw new AppError("الرابط منتهي أو مستخدم، اطلب رابطاً جديداً من المدير", 410);
  return changePassword(req, reset.userId, passwordHash);
}

/** For a super admin who is locked out. Off unless ADMIN_RECOVERY_CODE is set in Netlify. */
export async function recoverAdmin(req: Request, input: { email: string; code: string; password: string }) {
  const expected = process.env.ADMIN_RECOVERY_CODE;
  const refused = new AppError("البريد أو رمز الطوارئ غير صحيح", 403);
  if (!expected || expected.length < 12 || !sameSecret(input.code.trim(), expected)) throw refused;
  const admin = await one<{ _id: string }>(
    `SELECT u."_id" FROM users u JOIN "userProfiles" p ON p."userId" = u."_id"
     WHERE u.email = $1 AND p.role = 'super_admin'`, [input.email]);
  if (!admin) throw refused;
  const passwordHash = await hashPassword(input.password);
  const fresh = await one(
    `INSERT INTO "usedRecoveryCodes" ("codeHash") VALUES ($1) ON CONFLICT DO NOTHING RETURNING "codeHash"`,
    [sha256(expected)]);
  if (!fresh) throw new AppError("استُخدم هذا الرمز سابقاً، ضع رمزاً جديداً في Netlify", 403);
  return changePassword(req, admin._id, passwordHash);
}

export async function signOut(req: Request) {
  const token = readToken(req);
  if (token) await q(`DELETE FROM sessions WHERE "tokenHash" = $1`, [sha256(token)]);
  return cookie("", 0, isSecure(req));
}
