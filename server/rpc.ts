import { z } from "zod";
import type { User, UserProfile } from "./types";

/** An error whose message is safe to show to the user. */
export class AppError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

export interface Ctx { user: User; profile: UserProfile | null }
export type Access = "signedIn" | "approved" | "admin" | "superAdmin";

export interface Handler<S extends z.ZodType, R> {
  access: Access;
  args: S;
  run: (ctx: Ctx, args: z.output<S>) => Promise<R>;
}

/** Every handler has to name who may call it. */
export const fn = <S extends z.ZodType, R>(access: Access, args: S, run: Handler<S, R>["run"]): Handler<S, R> => ({
  access, args, run,
});

export const isAdmin = (profile: UserProfile | null) =>
  profile?.status === "approved" && (profile.role === "admin" || profile.role === "super_admin");

export function checkAccess(access: Access, profile: UserProfile | null) {
  if (access === "signedIn") return;
  if (profile?.status !== "approved") throw new AppError("حسابك بانتظار موافقة المدير", 403);
  if (access === "admin" && !isAdmin(profile)) throw new AppError("هذا الإجراء متاح للمدير فقط", 403);
  if (access === "superAdmin" && profile.role !== "super_admin")
    throw new AppError("هذا الإجراء متاح للمدير الافتراضي فقط", 403);
}

export function requireOwnerOrAdmin(ctx: Ctx, createdBy: string) {
  if (ctx.user._id !== createdBy && !isAdmin(ctx.profile))
    throw new AppError("ليس لديك صلاحية لتنفيذ هذا الإجراء", 403);
}

export const none = z.object({});
export const uuid = z.uuid();
export const text = z.string().trim().min(1, "يرجى ملء جميع الحقول المطلوبة").max(5000);
export const year = z.number().int().min(2000).max(2100);
export const month = z.number().int().min(1).max(12);
