import { json, requireUser } from "@/lib/api";
import { db } from "@/db";

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  let body: { channelId?: number };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid body" }, 400);
  }
  const channelId = Number(body.channelId);
  if (!Number.isFinite(channelId)) return json({ error: "channelId required" }, 400);

  const { rows } = await db.query(
    `SELECT c.id, c.type FROM channels c
     JOIN server_members sm ON sm.server_id = c.server_id AND sm.user_id = $2
     WHERE c.id = $1`,
    [channelId, auth.id]
  );
  const channel = rows[0];
  if (!channel) return json({ error: "Channel not found" }, 404);
  if (channel.type !== "voice") return json({ error: "Not a voice channel" }, 400);

  await db.query(
    `INSERT INTO voice_states (user_id, channel_id, muted, deafened, joined_at)
     VALUES ($1,$2,false,false, now())
     ON CONFLICT (user_id) DO UPDATE SET channel_id = EXCLUDED.channel_id, muted = false, deafened = false, joined_at = now()`,
    [auth.id, channelId]
  );
  return json({ ok: true });
}

export async function DELETE() {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  await db.query("DELETE FROM voice_states WHERE user_id = $1", [auth.id]);
  return json({ ok: true });
}
