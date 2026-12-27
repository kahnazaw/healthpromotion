import type { Config, Context } from "@netlify/functions";
import { z } from "zod";
import { checkOrigin, recoverAdmin, resetPassword, signIn, signOut, signUp } from "../../server/auth";
import { readJson, respond } from "../../server/respond";
import { AppError } from "../../server/rpc";

const email = z.string().trim().toLowerCase().max(200).pipe(z.email("البريد الإلكتروني غير صحيح"));
const password = z.string().min(8, "كلمة المرور يجب أن تكون 8 أحرف على الأقل").max(200);
const name = z.string().trim().min(2, "يرجى إدخال الاسم").max(100);

export default (req: Request, context: Context) =>
  respond(async () => {
    checkOrigin(req);
    let cookie: string;
    switch (context.params.action) {
      case "sign-up":
        cookie = await signUp(req, z.object({ name, email, password }).parse(await readJson(req)));
        break;
      case "sign-in":
        cookie = await signIn(req, z.object({ email, password: z.string().max(200) }).parse(await readJson(req)));
        break;
      case "reset":
        cookie = await resetPassword(req, z.object({ token: z.string().max(200), password }).parse(await readJson(req)));
        break;
      case "recover-admin":
        cookie = await recoverAdmin(req,
          z.object({ email, code: z.string().max(200), password }).parse(await readJson(req)));
        break;
      case "sign-out":
        cookie = await signOut(req);
        break;
      default:
        throw new AppError("إجراء غير معروف", 404);
    }
    return Response.json({ ok: true }, { headers: { "Set-Cookie": cookie, "Cache-Control": "no-store" } });
  });

export const config: Config = {
  path: "/api/auth/:action",
  method: "POST",
  // Slows down password guessing.
  rateLimit: { windowSize: 60, windowLimit: 15, aggregateBy: ["ip", "domain"] },
};
