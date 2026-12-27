import { z } from "zod";
import { del, get, one, patch, q } from "../db";
import { notify, notifyAdmins } from "../notify";
import { AppError, fn, isAdmin, month, requireOwnerOrAdmin, uuid, year, type Ctx } from "../rpc";
import type { MonthlyStats, PeriodStats, WeeklyStats } from "../types";

const status = z.enum(["draft", "submitted", "approved", "rejected"]);
const dataField = z.string().max(200_000).refine((s) => {
  try { return typeof JSON.parse(s) === "object"; } catch { return false; }
}, "بيانات غير صالحة");

/** Monthly and weekly statistics work the same way and differ only in the period. */
function periodHandlers<T extends PeriodStats, P extends "month" | "week">(
  table: string, period: P, periodSchema: z.ZodNumber, label: (n: number) => string,
) {
  const key = z.object({ [period]: periodSchema, year, healthCenterId: uuid } as Record<P, z.ZodNumber> & {
    year: typeof year; healthCenterId: typeof uuid;
  });
  type Key = { year: number; healthCenterId: string } & Record<P, number>;
  const find = (k: Key) =>
    one<T>(`SELECT * FROM "${table}" WHERE "healthCenterId" = $1 AND year = $2 AND ${period} = $3`,
      [k.healthCenterId, k.year, k[period]]);
  const periodOf = (row: T) => label((row as unknown as Record<P, number>)[period]);
  const checkEditable = (ctx: Ctx, row: T) => {
    if (row.status === "approved" && !isAdmin(ctx.profile))
      throw new AppError("تمت الموافقة على هذه الإحصائيات ولا يمكن تعديلها", 403);
  };

  return {
    get: fn("approved", key, (_ctx, args) => find(args as unknown as Key)),

    createOrUpdate: fn("approved", key.extend({ data: dataField }), async (ctx, args) => {
      const k = args as unknown as Key & { data: string };
      const existing = await find(k);
      if (existing) checkEditable(ctx, existing);
      const row = await one<{ _id: string }>(
        `INSERT INTO "${table}" ("healthCenterId", year, ${period}, data, "createdBy") VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT ("healthCenterId", year, ${period}) DO UPDATE SET data = $4 RETURNING "_id"`,
        [k.healthCenterId, k.year, k[period], k.data, ctx.user._id]);
      return row!._id;
    }),

    submit: fn("approved", z.object({ id: uuid }), async (ctx, { id }) => {
      const row = await get<T>(table, id);
      if (!row) throw new AppError("الإحصائيات غير موجودة", 404);
      checkEditable(ctx, row);
      await patch(table, id, { status: "submitted", submittedAt: Date.now() });
      const center = await get<{ name: string }>("healthCenters", row.healthCenterId);
      await notifyAdmins({
        title: "إحصائيات جديدة للمراجعة",
        message: `تم إرسال إحصائيات ${periodOf(row)} من ${center?.name ?? "مركز صحي"}`,
        type: "info",
        link: "review",
      });
      return null;
    }),

    review: fn("admin", z.object({ id: uuid, status: z.enum(["approved", "rejected"]), notes: z.string().max(5000).optional() }),
      async (ctx, args) => {
        const row = await get<T>(table, args.id);
        if (!row) throw new AppError("الإحصائيات غير موجودة", 404);
        await patch(table, args.id, {
          status: args.status, reviewedBy: ctx.user._id, reviewedAt: Date.now(), reviewNotes: args.notes,
        });
        const approved = args.status === "approved";
        await notify(row.createdBy, {
          title: approved ? "تمت الموافقة على الإحصائيات" : "تم رفض الإحصائيات",
          message: args.notes || `تم ${approved ? "قبول" : "رفض"} إحصائيات ${periodOf(row)}`,
          type: approved ? "success" : "error",
        });
        return null;
      }),

    listByCenter: fn("approved", z.object({ healthCenterId: uuid }), (_ctx, { healthCenterId }) =>
      q<T>(`SELECT * FROM "${table}" WHERE "healthCenterId" = $1 ORDER BY year DESC, ${period} DESC`, [healthCenterId])),

    listAll: fn("admin", z.object({ status: z.union([status, z.literal("")]).optional() }), (_ctx, args) =>
      q<T>(`SELECT * FROM "${table}" WHERE $1 = '' OR status = $1 ORDER BY "_creationTime" DESC`, [args.status ?? ""])),

    remove: fn("approved", z.object({ id: uuid }), async (ctx, { id }) => {
      const row = await get<T>(table, id);
      if (!row) return null;
      requireOwnerOrAdmin(ctx, row.createdBy);
      checkEditable(ctx, row);
      await del(table, id);
      return null;
    }),
  };
}

export const monthlyStats = periodHandlers<MonthlyStats, "month">("monthlyStats", "month", month, (n) => `شهر ${n}`);
export const weeklyStats = periodHandlers<WeeklyStats, "week">(
  "weeklyStats", "week", z.number().int().min(1).max(53), (n) => `الأسبوع ${n}`);

