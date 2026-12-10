import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.DATABASE_URL ?? "";
  const host = url.replace(/^postgres(ql)?:\/\/[^@]*@/, "").split("/")[0].split("?")[0];
  try {
    const r = await db.execute(sql`select count(*)::int as n from users`);
    return NextResponse.json({ ok: true, host, users: r.rows[0]?.n ?? 0 });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      host,
      hasUrl: Boolean(url),
      message: error instanceof Error ? error.message : String(error),
      cause:
        error && typeof error === "object" && "cause" in error
          ? String((error as { cause?: unknown }).cause)
          : null,
    });
  }
}
