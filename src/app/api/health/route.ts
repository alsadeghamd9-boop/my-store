import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { ensureSchema } from "@/db/bootstrap";
import { listBrands, listCategories, searchProducts } from "@/db/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const out: Record<string, unknown> = {};
  try {
    await ensureSchema();
    const r = await db.execute(sql`select count(*)::int as n from users`);
    out.users = r.rows[0]?.n ?? 0;
  } catch (error) {
    out.db = error instanceof Error ? error.message : String(error);
  }
  for (const [name, run] of Object.entries({
    categories: () => listCategories(),
    brands: () => listBrands(),
    products: () => searchProducts({ perPage: 3 } as never),
  })) {
    try {
      const value = await (run as () => Promise<unknown>)();
      out[name] = Array.isArray(value) ? `ok ${value.length}` : "ok";
    } catch (error) {
      out[name] = error instanceof Error ? error.message : String(error);
      if (error && typeof error === "object" && "cause" in error) {
        out[`${name}Cause`] = String((error as { cause?: unknown }).cause);
      }
    }
  }
  return NextResponse.json(out);
}
