import OpenAI from "openai";
import { z } from "zod";
import { del, get, patch, pool, q } from "../db";
import { AppError, fn, none, requireOwnerOrAdmin, text, uuid } from "../rpc";
import type { Poster } from "../types";

const POSTERS = `SELECT p.*, '/api/posters/' || p."_id" || '/image' AS "imageUrl",
    (SELECT avg(rating)::float8 FROM "posterRatings" r WHERE r."posterId" = p."_id") AS rating,
    (SELECT count(*)::int FROM "posterRatings" r WHERE r."posterId" = p."_id") AS "ratingCount"
  FROM posters p`;

const STYLES: Record<string, string> = {
  modern: "modern and contemporary",
  professional: "professional and official",
  colorful: "colorful and eye-catching",
  minimal: "minimal and clean",
};

async function ownPoster(ctx: Parameters<typeof requireOwnerOrAdmin>[0], id: string) {
  const poster = await get<Poster>("posters", id);
  if (!poster) throw new AppError("البوستر غير موجود", 404);
  requireOwnerOrAdmin(ctx, poster.createdBy);
}

export const posters = {
  list: fn("approved", none, () => q<Poster>(`${POSTERS} ORDER BY p."_creationTime" DESC`)),

  update: fn("approved", z.object({ id: uuid, title: text, description: text }), async (ctx, { id, ...fields }) => {
    await ownPoster(ctx, id);
    await patch("posters", id, fields);
    return null;
  }),

  remove: fn("approved", z.object({ id: uuid }), async (ctx, { id }) => {
    await ownPoster(ctx, id);
    await del("posters", id);
    return null;
  }),

  generateWithAI: fn("approved",
    z.object({
      title: text.max(200), description: text.max(1500), campaignId: uuid.optional(), style: z.string().optional(),
    }),
    async (ctx, args) => {
      // Netlify AI Gateway supplies the key and address by itself.
      if (!process.env.OPENAI_API_KEY) throw new AppError("خدمة توليد الصور غير مفعّلة على Netlify بعد", 503);
      const prompt = `Design a print-ready vertical health awareness poster in Arabic.
Headline, written exactly as given: "${args.title}"
Topic: ${args.description}
Style: ${STYLES[args.style ?? ""] ?? STYLES.modern}, clean layout, vibrant colors, relevant health imagery.
Keep the Arabic text short, large, correctly joined and right-to-left. Add no logos and no invented statistics.`;
      // Functions stop after 60 seconds, so give up a little earlier with a clear message.
      const openai = new OpenAI({ timeout: 52_000, maxRetries: 0 });
      let image: string | undefined;
      try {
        const result = await openai.images.generate({
          model: "gpt-image-2.5-flare", prompt, size: "1024x1536", quality: "medium",
          output_format: "jpeg", output_compression: 85,
        });
        image = result.data?.[0]?.b64_json;
      } catch (error) {
        console.error("Poster generation failed", error);
        throw new AppError("تعذّر توليد البوستر الآن، حاول بعد قليل", 502);
      }
      if (!image) throw new AppError("لم تصل صورة من خدمة التوليد، حاول مرة أخرى", 502);

      const client = await pool().connect();
      try {
        await client.query("BEGIN");
        const { rows } = await client.query(
          `INSERT INTO posters (title, description, prompt, "campaignId", "createdBy")
           VALUES ($1, $2, $3, $4, $5) RETURNING "_id"`,
          [args.title, args.description, prompt, args.campaignId ?? null, ctx.user._id]);
        const posterId = rows[0]._id as string;
        await client.query(`INSERT INTO "posterImages" ("posterId", "contentType", bytes) VALUES ($1, 'image/jpeg', $2)`,
          [posterId, Buffer.from(image, "base64")]);
        await client.query("COMMIT");
        return { posterId, imageUrl: `/api/posters/${posterId}/image` };
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    }),
};

export const posterFeatures = {
  togglePin: fn("admin", z.object({ id: uuid }), async (_ctx, { id }) => {
    await q(`UPDATE posters SET "isPinned" = NOT "isPinned" WHERE "_id" = $1`, [id]);
    return null;
  }),
  listFeatured: fn("approved", none, () =>
    q<Poster>(`${POSTERS} WHERE p."isPinned" ORDER BY p."_creationTime" DESC LIMIT 6`)),
  listTopRated: fn("approved", none, () =>
    q<Poster>(`SELECT * FROM (${POSTERS}) t WHERE rating IS NOT NULL ORDER BY rating DESC, "ratingCount" DESC LIMIT 6`)),
};

export const posterRatings = {
  rate: fn("approved", z.object({ posterId: uuid, rating: z.number().int().min(1).max(5) }),
    async (ctx, { posterId, rating }) => {
      await q(
        `INSERT INTO "posterRatings" ("posterId", "userId", rating) VALUES ($1, $2, $3)
         ON CONFLICT ("posterId", "userId") DO UPDATE SET rating = $3`, [posterId, ctx.user._id, rating]);
      return null;
    }),
};
