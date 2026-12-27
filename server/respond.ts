import { z } from "zod";
import { AppError } from "./rpc";

/** Runs a request and turns known errors into Arabic messages. Unknown ones are only logged. */
export async function respond(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof AppError) return Response.json({ error: error.message }, { status: error.status });
    if (error instanceof z.ZodError) {
      const custom = error.issues.find((issue) => /[\u0600-\u06FF]/.test(issue.message));
      return Response.json({ error: custom?.message ?? "البيانات المدخلة غير صحيحة" }, { status: 400 });
    }
    if ((error as { code?: string }).code === "23503")
      return Response.json({ error: "لا يمكن إتمام العملية لوجود بيانات مرتبطة" }, { status: 409 });
    if ((error as { code?: string }).code === "23505")
      return Response.json({ error: "هذا السجل موجود مسبقاً" }, { status: 409 });
    console.error(error);
    return Response.json({ error: "حدث خطأ غير متوقع، حاول مرة أخرى" }, { status: 500 });
  }
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new AppError("طلب غير صالح");
  }
}
