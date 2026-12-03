import { json, requireUser, slugifyChannel } from "@/lib/api";
import { db } from "@/db";

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  let body: { serverId?: number; name?: string; type?: string; category?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid body" }, 400);
  }
  const serverId = Number(body.serverId);
  const type = body.type === "voice" ? "voice" : "text";
  const rawName = (body.name ?? "").trim();
  const category = (body.category ?? "GENERAL").trim().toUpperCase().slice(0, 40) || "GENERAL";
  if (!Number.isFinite(serverId) || rawName.length < 1) return json({ error: "serverId and name are required" }, 400);

  const { rows: membership } = await db.query(
    "SELECT role FROM server_members WHERE server_id = $1 AND user_id = $2",
    [serverId, auth.id]
  );
  if (!membership.length || membership[0].role === "member")
    return json({ error: "Only admins can create channels" }, 403);

  const name = type === "voice" ? rawName.slice(0, 48) : slugifyChannel(rawName);
  if (!name) return json({ error: "Channel name becomes empty after filtering — try letters/numbers" }, 400);

  const { rows: posRows } = await db.query(
    "SELECT COALESCE(MAX(position), -1) + 1 AS pos FROM channels WHERE server_id = $1 AND category = $2",
    [serverId, category]
  );
  const { rows } = await db.query(
    "INSERT INTO channels (server_id, name, type, category, position) VALUES ($1,$2,$3,$4,$5) RETURNING id",
    [serverId, name, type, category, posRows[0].pos]
  );
  return json({ id: rows[0].id, name, type, category }, 201);
}
