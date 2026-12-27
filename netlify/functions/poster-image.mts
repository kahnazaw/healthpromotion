import type { Config, Context } from "@netlify/functions";
import { one } from "../../server/db";
import { respond } from "../../server/respond";
import { AppError, uuid } from "../../server/rpc";

// Open to anyone with the link, so that awareness posters can be shared.
export default (_req: Request, context: Context) =>
  respond(async () => {
    const id = uuid.safeParse(context.params.id);
    const image = id.success
      ? await one<{ contentType: string; bytes: Buffer }>(`SELECT * FROM "posterImages" WHERE "posterId" = $1`, [id.data])
      : null;
    if (!image) throw new AppError("الصورة غير موجودة", 404);
    return new Response(new Uint8Array(image.bytes), {
      headers: { "Content-Type": image.contentType, "Cache-Control": "public, max-age=3600" },
    });
  });

export const config: Config = { path: "/api/posters/:id/image", method: "GET" };
