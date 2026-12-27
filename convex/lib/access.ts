import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";

type Ctx = QueryCtx | MutationCtx;

async function getApprovedProfile(ctx: Ctx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) return null;
  const profile = await ctx.db
    .query("userProfiles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .first();
  return profile?.status === "approved" ? profile : null;
}

const isAdmin = (role: string) => role === "admin" || role === "super_admin";

/** The signed-in user's id, only once an admin has approved the account. */
export async function getApprovedUserId(ctx: Ctx) {
  return (await getApprovedProfile(ctx))?.userId ?? null;
}

/** The signed-in user's id, only for an approved admin. */
export async function getAdminUserId(ctx: Ctx) {
  const profile = await getApprovedProfile(ctx);
  return profile && isAdmin(profile.role) ? profile.userId : null;
}

/** Stops the call unless the user is an admin or created the record. */
export async function requireOwnerOrAdmin(ctx: Ctx, createdBy: string) {
  const profile = await getApprovedProfile(ctx);
  if (!profile || (!isAdmin(profile.role) && profile.userId !== createdBy)) {
    throw new ConvexError("ليس لديك صلاحية لتنفيذ هذا الإجراء");
  }
}
