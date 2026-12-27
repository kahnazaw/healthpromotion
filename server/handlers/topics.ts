import { z } from "zod";
import { get, insert, patch, q } from "../db";
import { AppError, fn, text, uuid } from "../rpc";
import type { StatCategory, StatTopic } from "../types";

const filter = z.object({ includeInactive: z.boolean().optional() });
const fields = z.object({
  name: text, nameAr: text, order: z.number().finite(), description: z.string().max(5000).optional(),
});
const changes = fields.partial().extend({ id: uuid, isActive: z.boolean().optional() });

export const statCategories = {
  list: fn("approved", filter, (_ctx, { includeInactive = false }) =>
    q<StatCategory>(`SELECT * FROM "statCategories" WHERE "isActive" OR $1 ORDER BY "order"`, [includeInactive])),
  create: fn("admin", fields, (ctx, args) => insert("statCategories", { ...args, createdBy: ctx.user._id })),
  update: fn("admin", changes, async (_ctx, { id, ...values }) => {
    if (!(await patch("statCategories", id, values))) throw new AppError("التصنيف غير موجود", 404);
    return id;
  }),
};

export const statTopics = {
  list: fn("approved", filter, (_ctx, { includeInactive = false }) =>
    q<StatTopic>(
      `SELECT t.* FROM "statTopics" t JOIN "statCategories" c ON c."_id" = t."categoryId"
       WHERE t."isActive" OR $1 ORDER BY c."order", t."order"`, [includeInactive])),
  create: fn("admin", fields.extend({ categoryId: uuid }), async (ctx, args) => {
    if (!(await get("statCategories", args.categoryId))) throw new AppError("التصنيف غير موجود", 404);
    return insert("statTopics", { ...args, createdBy: ctx.user._id });
  }),
  update: fn("admin", changes.extend({ categoryId: uuid.optional() }), async (_ctx, { id, ...values }) => {
    if (!(await patch("statTopics", id, values))) throw new AppError("الموضوع غير موجود", 404);
    return id;
  }),
};
