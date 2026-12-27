import { z } from "zod";
import { del, get, insert, one, patch, q } from "../db";
import { notify } from "../notify";
import { AppError, fn, none, requireOwnerOrAdmin, text, uuid } from "../rpc";
import type { Activity, Campaign, HealthCenter } from "../types";

const time = z.number().finite();
const centerFields = z.object({ name: text, location: text, phone: text });

export const healthCenters = {
  list: fn("approved", none, () => q<HealthCenter>(`SELECT * FROM "healthCenters" ORDER BY "_creationTime"`)),
  create: fn("approved", centerFields, (_ctx, args) => insert("healthCenters", args)),
  update: fn("approved", centerFields.extend({ id: uuid }), async (_ctx, { id, ...fields }) => {
    if (!(await patch("healthCenters", id, fields))) throw new AppError("المركز غير موجود", 404);
    return id;
  }),
  remove: fn("admin", z.object({ id: uuid }), async (_ctx, { id }) => {
    await del("healthCenters", id);
    return null;
  }),
};

export const campaigns = {
  list: fn("approved", none, () =>
    q<Campaign & { centerName: string }>(
      `SELECT c.*, h.name AS "centerName" FROM campaigns c JOIN "healthCenters" h ON h."_id" = c."healthCenterId"
       ORDER BY c."_creationTime" DESC`)),

  create: fn("approved",
    z.object({
      title: text, description: text, startDate: time, endDate: time, healthCenterId: uuid, targetAudience: text,
    }),
    async (ctx, args) => {
      const id = await insert("campaigns", { ...args, createdBy: ctx.user._id });
      await notify(ctx.user._id, {
        title: "تم إنشاء حملة جديدة", message: `تم إنشاء حملة "${args.title}" بنجاح`, type: "success",
      });
      return id;
    }),

  updateStatus: fn("approved",
    z.object({ id: uuid, status: z.enum(["planned", "active", "completed"]) }),
    async (_ctx, { id, status }) => {
      const campaign = await get<Campaign>("campaigns", id);
      if (!campaign) throw new AppError("الحملة غير موجودة", 404);
      await patch("campaigns", id, { status });
      if (status !== "planned") {
        await notify(campaign.createdBy, {
          title: "تحديث حالة الحملة",
          message: `${status === "active" ? "بدأت" : "اكتملت"} حملة "${campaign.title}"`,
          type: status === "active" ? "info" : "success",
        });
      }
      return id;
    }),

  remove: fn("approved", z.object({ id: uuid }), async (ctx, { id }) => {
    const campaign = await get<Campaign>("campaigns", id);
    if (!campaign) return null;
    requireOwnerOrAdmin(ctx, campaign.createdBy);
    await del("campaigns", id);
    return null;
  }),

  stats: fn("approved", none, async () =>
    (await one<{ total: number; active: number; completed: number; planned: number }>(
      `SELECT count(*)::int AS total,
        count(*) FILTER (WHERE status = 'active')::int AS active,
        count(*) FILTER (WHERE status = 'completed')::int AS completed,
        count(*) FILTER (WHERE status = 'planned')::int AS planned FROM campaigns`))!),
};

const THREE_DAYS = 3 * 86_400_000;

export const activities = {
  create: fn("approved",
    z.object({
      campaignId: uuid, activityType: text, date: time, location: text,
      attendees: z.number().int().min(0).max(1_000_000), notes: z.string().max(5000).optional(),
    }),
    async (ctx, args) => {
      const campaign = await get<Campaign>("campaigns", args.campaignId);
      if (!campaign) throw new AppError("الحملة غير موجودة", 404);
      const id = await insert("activities", { ...args, createdBy: ctx.user._id });
      await notify(ctx.user._id, {
        title: "تم إضافة نشاط جديد", message: `تم إضافة نشاط جديد لحملة "${campaign.title}"`, type: "success",
      });
      if (args.date >= Date.now() && args.date <= Date.now() + THREE_DAYS) {
        await notify(ctx.user._id, {
          title: "نشاط قادم قريباً",
          message: `نشاط "${campaign.title}" في ${args.location} خلال 3 أيام`,
          type: "warning",
        });
      }
      return id;
    }),

  listByCampaign: fn("approved", z.object({ campaignId: uuid }), (_ctx, { campaignId }) =>
    q<Activity>(`SELECT * FROM activities WHERE "campaignId" = $1 ORDER BY "_creationTime" DESC`, [campaignId])),

  stats: fn("approved", none, async () => {
    const rows = await q<{ activityType: string; n: number; attendees: number }>(
      `SELECT "activityType", count(*)::int AS n, sum(attendees)::int AS attendees FROM activities GROUP BY 1`);
    return {
      total: rows.reduce((sum, r) => sum + r.n, 0),
      totalAttendees: rows.reduce((sum, r) => sum + r.attendees, 0),
      byType: Object.fromEntries(rows.map((r) => [r.activityType, r.n])) as Record<string, number>,
    };
  }),
};

export const dashboard = {
  stats: fn("approved", none, async () => {
    const r = (await one<Record<string, number>>(
      `SELECT
        (SELECT count(*)::int FROM "healthCenters") AS centers,
        (SELECT count(*)::int FROM "healthCenters" WHERE "isActive") AS "activeCenters",
        (SELECT count(*)::int FROM campaigns) AS campaigns,
        (SELECT count(*)::int FROM campaigns WHERE status = 'active') AS "activeCampaigns",
        (SELECT count(*)::int FROM campaigns WHERE status = 'completed') AS "completedCampaigns",
        (SELECT count(*)::int FROM activities) AS activities,
        (SELECT count(*)::int FROM activities WHERE date >= $1) AS recent,
        (SELECT coalesce(sum(attendees), 0)::int FROM activities) AS attendees,
        (SELECT count(*)::int FROM posters) AS posters`,
      [Date.now() - 30 * 86_400_000]))!;
    return {
      healthCenters: { total: r.centers, active: r.activeCenters },
      campaigns: { total: r.campaigns, active: r.activeCampaigns, completed: r.completedCampaigns },
      activities: { total: r.activities, recent: r.recent, totalAttendees: r.attendees },
      posters: { total: r.posters },
    };
  }),
  recentActivities: fn("approved", none, () =>
    q<Activity & { campaignTitle: string }>(
      `SELECT a.*, coalesce(c.title, 'غير محدد') AS "campaignTitle"
       FROM activities a LEFT JOIN campaigns c ON c."_id" = a."campaignId"
       ORDER BY a."_creationTime" DESC LIMIT 10`)),
};
