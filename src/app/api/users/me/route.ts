import { json, requireUser } from "@/lib/api";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";

const STATUSES = new Set(["online", "idle", "dnd", "invisible"]);

export async function PATCH(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  let body: {
    displayName?: string;
    avatarHue?: number;
    status?: string;
    customStatus?: string | null;
    bio?: string | null;
  };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid body" }, 400);
  }

  const patch: Partial<typeof users.$inferInsert> = {};
  if (typeof body.displayName === "string") {
    const v = body.displayName.trim();
    if (v.length < 1 || v.length > 40) return json({ error: "Display name must be 1–40 chars" }, 400);
    patch.displayName = v;
  }
  if (typeof body.avatarHue === "number" && Number.isFinite(body.avatarHue)) {
    patch.avatarHue = Math.max(0, Math.min(359, Math.floor(body.avatarHue)));
  }
  if (typeof body.status === "string" && STATUSES.has(body.status)) {
    patch.status = body.status;
  }
  if (typeof body.customStatus === "string" || body.customStatus === null) {
    patch.customStatus = body.customStatus?.trim().slice(0, 128) || null;
  }
  if (typeof body.bio === "string" || body.bio === null) {
    patch.bio = body.bio?.trim().slice(0, 280) || null;
  }
  if (!Object.keys(patch).length) return json({ error: "Nothing to update" }, 400);

  await db.with((orm) => orm.update(users).set(patch).where(eq(users.id, auth.id)));
  return json({ ok: true });
}
