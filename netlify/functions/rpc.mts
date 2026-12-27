import type { Config } from "@netlify/functions";
import type { z } from "zod";
import { checkOrigin, currentUser } from "../../server/auth";
import { one } from "../../server/db";
import { handlers } from "../../server/handlers";
import { readJson, respond } from "../../server/respond";
import { AppError, checkAccess, type Handler } from "../../server/rpc";
import type { UserProfile } from "../../server/types";

function findHandler(name: unknown) {
  const [group, method] = String(name).split(".");
  const methods = Object.hasOwn(handlers, group) ? handlers[group as keyof typeof handlers] : undefined;
  if (!methods || !Object.hasOwn(methods, method)) throw new AppError("إجراء غير معروف", 404);
  return (methods as unknown as Record<string, Handler<z.ZodType, unknown>>)[method];
}

export default (req: Request) =>
  respond(async () => {
    checkOrigin(req);
    const body = (await readJson(req)) as { fn?: unknown; args?: unknown };
    const handler = findHandler(body?.fn);
    const user = await currentUser(req);
    if (!user) throw new AppError("يجب تسجيل الدخول أولاً", 401);
    const profile = await one<UserProfile>(`SELECT * FROM "userProfiles" WHERE "userId" = $1`, [user._id]);
    checkAccess(handler.access, profile);
    const value = await handler.run({ user, profile }, handler.args.parse(body.args ?? {}));
    return Response.json({ value: value ?? null }, { headers: { "Cache-Control": "no-store" } });
  });

export const config: Config = { path: "/api/rpc", method: "POST" };
