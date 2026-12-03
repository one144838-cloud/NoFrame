import { json, requireUser } from "@/lib/api";
import { db } from "@/db";

export async function PATCH(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  let body: { muted?: boolean; deafened?: boolean };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid body" }, 400);
  }
  const fields: string[] = [];
  const values: unknown[] = [];
  if (typeof body.muted === "boolean") {
    values.push(body.muted);
    fields.push(`muted = $${values.length}`);
  }
  if (typeof body.deafened === "boolean") {
    values.push(body.deafened);
    fields.push(`deafened = $${values.length}`);
  }
  if (!fields.length) return json({ error: "Nothing to update" }, 400);
  values.push(auth.id);
  await db.query(`UPDATE voice_states SET ${fields.join(", ")} WHERE user_id = $${values.length}`, values);
  return json({ ok: true });
}
