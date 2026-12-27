import { z } from "zod";
import { one, q } from "../db";
import { AppError, fn, isAdmin, month, none, uuid, year } from "../rpc";
import { monthKey, monthRange, monthsAgo } from "../time";
import type { DailyData, DailyReport, StatCategory, StatTopic, SubItem } from "../types";

const count = z.number().int().min(0).max(1_000_000);
const dailyData = z.record(uuid, z.object({
  individualMeetings: count, lectures: count, seminars: count, healthEvents: count,
}));
const FIELDS = ["individualMeetings", "lectures", "seminars", "healthEvents"] as const;

function sumReports(reports: { data: DailyData }[]) {
  const total: DailyData = {};
  for (const { data } of reports) {
    for (const [topicId, item] of Object.entries(data)) {
      const sum: SubItem = (total[topicId] ??= { individualMeetings: 0, lectures: 0, seminars: 0, healthEvents: 0 });
      for (const field of FIELDS) sum[field] += item[field] ?? 0;
    }
  }
  return total;
}

const submittedReports = (y: number, m: number) => {
  const { start, end } = monthRange(y, m);
  return q<DailyReport>(
    `SELECT * FROM "dailyHealthStats" WHERE status = 'submitted' AND "submissionDate" >= $1 AND "submissionDate" < $2`,
    [start, end]);
};

const period = z.object({ month, year });

export const stats = {
  getDailyReport: fn("approved", z.object({ healthCenterId: uuid, submissionDate: z.number() }), (_ctx, args) =>
    one<DailyReport>(`SELECT * FROM "dailyHealthStats" WHERE "healthCenterId" = $1 AND "submissionDate" = $2`,
      [args.healthCenterId, args.submissionDate])),

  submitDailyReport: fn("approved",
    z.object({
      healthCenterId: uuid, submissionDate: z.number().int(), status: z.enum(["draft", "submitted"]), data: dailyData,
    }),
    async (ctx, args) => {
      const existing = await one<DailyReport>(
        `SELECT * FROM "dailyHealthStats" WHERE "healthCenterId" = $1 AND "submissionDate" = $2`,
        [args.healthCenterId, args.submissionDate]);
      if (existing?.status === "submitted" && args.status === "draft" && !isAdmin(ctx.profile))
        throw new AppError("أُرسل تقرير هذا اليوم مسبقاً، ولا يمكن إرجاعه إلى مسودة");
      const row = await one<{ _id: string }>(
        `INSERT INTO "dailyHealthStats" ("healthCenterId", "submissionDate", "createdBy", status, "submittedAt", data)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT ("healthCenterId", "submissionDate")
         DO UPDATE SET status = $4, "submittedAt" = coalesce($5, "dailyHealthStats"."submittedAt"), data = $6
         RETURNING "_id"`,
        [args.healthCenterId, args.submissionDate, ctx.user._id, args.status,
          args.status === "submitted" ? Date.now() : null, JSON.stringify(args.data)]);
      return row!._id;
    }),

  getAggregatedStats: fn("admin", period, async (_ctx, args) => {
    const [reports, topics, categories] = await Promise.all([
      submittedReports(args.year, args.month),
      q<StatTopic>(`SELECT * FROM "statTopics"`),
      q<StatCategory>(`SELECT * FROM "statCategories"`),
    ]);
    const aggregated = sumReports(reports);
    const topicsOf = (matches: (c: StatCategory) => boolean) => {
      const category = categories.find(matches);
      return category ? topics.filter((t) => t.categoryId === category._id) : [];
    };
    const total = (items: StatTopic[], fields: readonly (keyof SubItem)[]) =>
      items.reduce((sum, t) => sum + fields.reduce((s, f) => s + (aggregated[t._id]?.[f] ?? 0), 0), 0);

    const vaccines = topicsOf((c) => c.nameAr.includes("التحصين") || /immunization/i.test(c.name))
      .filter((t) => t.nameAr.includes("لقاح الأطفال") || t.nameAr.includes("لقاح الطفل"));
    const maternal = topicsOf((c) =>
      c.nameAr.includes("رعاية الأم") || c.nameAr.includes("الأم والطفل") || /maternal|child/i.test(c.name));
    const range = monthRange(args.year, args.month);
    return {
      aggregated,
      highlights: {
        totalChildVaccines: total(vaccines, FIELDS),
        totalMaternalLectures: total(maternal, ["lectures"]),
        overallHealthEvents: Object.values(aggregated).reduce((sum, item) => sum + item.healthEvents, 0),
      },
      totalReports: reports.length,
      totalCenters: new Set(reports.map((r) => r.healthCenterId)).size,
      dateRange: { start: range.start, end: range.end - 1 },
    };
  }),
};

interface CenterStats {
  centerId: string; centerName: string; location: string; isActive: boolean; totalCampaigns: number;
  activeCampaigns: number; completedCampaigns: number; totalActivities: number; totalAttendees: number;
}
interface MonthCount { year: number; month: number; submitted: number; approved: number }

const monthCounts = async () => {
  const rows = await q<MonthCount>(
    `SELECT year, month, count(*) FILTER (WHERE status <> 'draft')::int AS submitted,
       count(*) FILTER (WHERE status = 'approved')::int AS approved FROM "monthlyStats" GROUP BY year, month`);
  return (p: { year: number; month: number }) =>
    rows.find((r) => r.year === p.year && r.month === p.month) ?? { ...p, submitted: 0, approved: 0 };
};

/** Months from oldest to newest, ending with the current one. */
const lastMonths = (n: number) => Array.from({ length: n }, (_, i) => monthsAgo(n - 1 - i));

const sumNumbers = (value: unknown): number =>
  typeof value === "number" ? value
    : value && typeof value === "object" ? Object.values(value).reduce<number>((s, v) => s + sumNumbers(v), 0) : 0;

export const managerAnalytics = {
  getAnalytics: fn("admin", none, async () => {
    const centerStats = await q<CenterStats>(
      `SELECT h."_id" AS "centerId", h.name AS "centerName", h.location, h."isActive",
        count(DISTINCT c."_id")::int AS "totalCampaigns",
        count(DISTINCT c."_id") FILTER (WHERE c.status = 'active')::int AS "activeCampaigns",
        count(DISTINCT c."_id") FILTER (WHERE c.status = 'completed')::int AS "completedCampaigns",
        count(a."_id")::int AS "totalActivities", coalesce(sum(a.attendees), 0)::int AS "totalAttendees"
       FROM "healthCenters" h LEFT JOIN campaigns c ON c."healthCenterId" = h."_id"
       LEFT JOIN activities a ON a."campaignId" = c."_id"
       GROUP BY h."_id" ORDER BY h."_creationTime"`);
    const counts = await monthCounts();
    const total = (field: "totalCampaigns" | "totalActivities" | "totalAttendees") =>
      centerStats.reduce((sum, c) => sum + c[field], 0);
    return {
      centerStats,
      monthlyData: lastMonths(6).map((p) => ({
        month: monthKey(p), centersReported: counts(p).approved, totalCenters: centerStats.length,
      })),
      topPerformers: [...centerStats].sort((a, b) => b.totalAttendees - a.totalAttendees).slice(0, 5),
      summary: {
        totalCenters: centerStats.length,
        activeCenters: centerStats.filter((c) => c.isActive).length,
        totalCampaigns: total("totalCampaigns"),
        totalActivities: total("totalActivities"),
        totalAttendees: total("totalAttendees"),
      },
    };
  }),

  comparePerformance: fn("admin", none, async () => {
    const counts = await monthCounts();
    const summary = (p: { year: number; month: number }) => {
      const { submitted, approved } = counts(p);
      return { month: monthKey(p), submitted, approved };
    };
    return { current: summary(monthsAgo(0)), previous: summary(monthsAgo(1)) };
  }),

  getTrends: fn("admin", none, async () => {
    const months = lastMonths(12);
    const approved = await q<{ year: number; month: number; data: string }>(
      `SELECT year, month, data FROM "monthlyStats" WHERE status = 'approved'`);
    const attended = await q<{ date: number; attendees: number }>(
      `SELECT date, attendees FROM activities WHERE date >= $1`, [monthRange(months[0].year, months[0].month).start]);
    return months.map((p) => {
      const reports = approved.filter((r) => r.year === p.year && r.month === p.month);
      const { start, end } = monthRange(p.year, p.month);
      return {
        month: monthKey(p),
        centersReported: reports.length,
        totalActivities: reports.reduce((sum, r) => sum + sumNumbers(JSON.parse(r.data)), 0),
        totalBeneficiaries: attended.filter((a) => a.date >= start && a.date < end)
          .reduce((sum, a) => sum + a.attendees, 0),
      };
    });
  }),
};
