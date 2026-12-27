import type { Config } from "@netlify/functions";
import { currentUser } from "../../server/auth";
import { respond } from "../../server/respond";

export default (req: Request) =>
  respond(async () => Response.json({ user: await currentUser(req) }, { headers: { "Cache-Control": "no-store" } }));

export const config: Config = { path: "/api/me", method: "GET" };
