import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { ensureSchema } from "@/db/bootstrap";

export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.DATABASE_URL ?? "";
  const host = url.replace(/^postgres(ql)?:\/\/[^@]*@/, "").split("/")[0].split("?")[0];
  const out: Record<string, unknown> = { host, hasUrl: Boolean(url) };
  try {
    await ensureSchema();
    out.schema = "ok";
  } catch (error) {
    out.schema = error instanceof Error ? error.message : String(error);
  }
  try {
    const r = await db.execute(sql`select count(*)::int as n from users`);
    out.ok = true;
    out.users = r.rows[0]?.n ?? 0;
  } catch (error) {
    out.ok = false;
    out.message = error instanceof Error ? error.message : String(error);
    if (error && typeof error === "object" && "cause" in error) {
      out.cause = String((error as { cause?: unknown }).cause);
    }
  }
  return NextResponse.json(out);
}
