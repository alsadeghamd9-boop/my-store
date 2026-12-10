import { eq } from "drizzle-orm";
import { db } from "@/db";
import { ensureBootstrap } from "@/db/bootstrap";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, ok, readJson, toStringValue } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * The users table only holds the shopper's name; delivery details are asked
 * for again at checkout, so nothing else is stored here.
 */
export async function PATCH(req: Request) {
  await ensureBootstrap();
  const user = await getCurrentUser();
  if (!user) return fail("يجب تسجيل الدخول", 401);

  const body = await readJson(req);
  if (!body) return fail("تعذّر قراءة الطلب. حدّث الصفحة وحاول مرة أخرى.");

  const name = toStringValue(body.name);
  if (name.length < 2) return fail("اكتب اسمك الكامل (حرفان على الأقل).");

  const [updated] = await db
    .update(users)
    .set({ name })
    .where(eq(users.id, user.id))
    .returning({ id: users.id, name: users.name, email: users.email, role: users.role });

  return ok({ user: updated });
}
