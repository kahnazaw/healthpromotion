import { z } from "zod";
import { del, get, insert, one, patch, q } from "../db";
import { createResetToken, sameSecret } from "../auth";
import { notify, notifyAdmins } from "../notify";
import { AppError, fn, none, text, uuid } from "../rpc";
import type { UserProfile } from "../types";

type ProfileWithUser = UserProfile & { userName: string; userEmail: string };
const PROFILES = `SELECT p.*, u.name AS "userName", u.email AS "userEmail"
  FROM "userProfiles" p JOIN users u ON u."_id" = p."userId"`;
const assignableRole = z.enum(["admin", "user"]);
const roleLabel = (role: string) => (role === "admin" ? "مدير" : "مستخدم");

async function pendingProfile(id: string) {
  const profile = await get<UserProfile>("userProfiles", id);
  if (!profile) throw new AppError("الملف التعريفي غير موجود", 404);
  if (profile.status !== "pending") throw new AppError("تمت معالجة هذا الطلب مسبقاً");
  return profile;
}

async function notSuperAdmin(id: string) {
  const profile = await get<UserProfile>("userProfiles", id);
  if (!profile) throw new AppError("الملف التعريفي غير موجود", 404);
  if (profile.role === "super_admin") throw new AppError("لا يمكن تعديل المدير الافتراضي أو حذفه", 403);
  return profile;
}

const superAdminExists = async () =>
  (await one(`SELECT 1 AS found FROM "userProfiles" WHERE role = 'super_admin'`)) !== null;

export const userManagement = {
  getCurrentUserProfile: fn("signedIn", none, async (ctx) => ctx.profile),

  createUserProfile: fn("signedIn", z.object({ healthCenterName: text, phone: z.string().max(50).optional() }),
    async (ctx, args) => {
      if (ctx.profile) throw new AppError("لديك ملف تعريف بالفعل");
      const id = await insert("userProfiles", { userId: ctx.user._id, role: "user", status: "pending", ...args });
      await notifyAdmins({
        title: "طلب تسجيل جديد",
        message: `طلب تسجيل جديد من ${ctx.user.name} - ${args.healthCenterName}`,
        type: "info",
        link: "users",
      });
      return id;
    }),

  /** True only until the first super admin exists. */
  setupNeeded: fn("signedIn", none, async () => !(await superAdminExists())),

  claimSuperAdmin: fn("signedIn", z.object({ code: z.string().max(200) }), async (ctx, { code }) => {
    const expected = process.env.ADMIN_SETUP_CODE;
    if (await superAdminExists()) throw new AppError("يوجد مدير افتراضي بالفعل", 403);
    if (!expected || !sameSecret(code.trim(), expected)) throw new AppError("رمز الإعداد غير صحيح", 403);
    // The unique index in the database lets only one of two simultaneous claims through.
    await q(
      `INSERT INTO "userProfiles" ("userId", role, status, "healthCenterName", "approvedAt")
       VALUES ($1, 'super_admin', 'approved', 'الإدارة العامة', $2)
       ON CONFLICT ("userId") DO UPDATE SET role = 'super_admin', status = 'approved', "approvedAt" = $2`,
      [ctx.user._id, Date.now()],
    );
    return null;
  }),

  getPendingRequests: fn("admin", none, () =>
    q<ProfileWithUser>(`${PROFILES} WHERE p.status = 'pending' ORDER BY p."_creationTime"`)),

  getAllUsers: fn("admin", none, () => q<ProfileWithUser>(`${PROFILES} ORDER BY p."_creationTime"`)),

  approveUser: fn("admin", z.object({ profileId: uuid, role: assignableRole }), async (ctx, { profileId, role }) => {
    const profile = await pendingProfile(profileId);
    await patch("userProfiles", profileId, {
      status: "approved", role, approvedBy: ctx.user._id, approvedAt: Date.now(),
    });
    await notify(profile.userId, {
      title: "تمت الموافقة على حسابك",
      message: `تمت الموافقة على حسابك بصلاحيات ${roleLabel(role)}`,
      type: "success",
    });
    return null;
  }),

  rejectUser: fn("admin", z.object({ profileId: uuid, reason: text }), async (ctx, { profileId, reason }) => {
    const profile = await pendingProfile(profileId);
    await patch("userProfiles", profileId, {
      status: "rejected", rejectionReason: reason, approvedBy: ctx.user._id, approvedAt: Date.now(),
    });
    await notify(profile.userId, {
      title: "تم رفض طلب التسجيل", message: `تم رفض طلب التسجيل. السبب: ${reason}`, type: "error",
    });
    return null;
  }),

  changeUserRole: fn("superAdmin", z.object({ profileId: uuid, newRole: assignableRole }),
    async (_ctx, { profileId, newRole }) => {
      const profile = await notSuperAdmin(profileId);
      await patch("userProfiles", profileId, { role: newRole });
      await notify(profile.userId, {
        title: "تم تغيير صلاحياتك", message: `تم تغيير صلاحياتك إلى ${roleLabel(newRole)}`, type: "info",
      });
      return null;
    }),

  /** Admins can reset users, and only the super admin can reset other admins. */
  createPasswordReset: fn("admin", z.object({ profileId: uuid }), async (ctx, { profileId }) => {
    const profile = await notSuperAdmin(profileId);
    if (profile.role === "admin" && ctx.profile?.role !== "super_admin")
      throw new AppError("إعادة تعيين كلمة مرور مدير متاحة للمدير الافتراضي فقط", 403);
    const token = await createResetToken(profile.userId);
    await notify(profile.userId, {
      title: "رابط تغيير كلمة المرور",
      message: `أصدر ${ctx.user.name} رابطاً لتغيير كلمة مرورك. إن لم تطلبه فتواصل مع مدير النظام.`,
      type: "warning",
    });
    return token;
  }),

  deleteUser: fn("superAdmin", z.object({ profileId: uuid }), async (_ctx, { profileId }) => {
    await notSuperAdmin(profileId);
    await del("userProfiles", profileId);
    return null;
  }),
};

const own = z.object({ id: uuid });
export const notifications = {
  list: fn("signedIn", none, (ctx) =>
    q<import("../types").Notification>(
      `SELECT * FROM notifications WHERE "userId" = $1 ORDER BY "_creationTime" DESC LIMIT 50`, [ctx.user._id])),
  unreadCount: fn("signedIn", none, async (ctx) =>
    (await one<{ n: number }>(
      `SELECT count(*)::int AS n FROM notifications WHERE "userId" = $1 AND NOT "isRead"`, [ctx.user._id]))!.n),
  markAsRead: fn("signedIn", own, async (ctx, { id }) => {
    await q(`UPDATE notifications SET "isRead" = true WHERE "_id" = $1 AND "userId" = $2`, [id, ctx.user._id]);
    return null;
  }),
  markAllAsRead: fn("signedIn", none, async (ctx) => {
    await q(`UPDATE notifications SET "isRead" = true WHERE "userId" = $1`, [ctx.user._id]);
    return null;
  }),
  remove: fn("signedIn", own, async (ctx, { id }) => {
    await q(`DELETE FROM notifications WHERE "_id" = $1 AND "userId" = $2`, [id, ctx.user._id]);
    return null;
  }),
};
