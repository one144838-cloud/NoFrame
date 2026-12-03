import { json, requireUser } from "@/lib/api";
import { db } from "@/db";

type Params = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Params) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const channelId = Number((await params).id);
  if (!Number.isFinite(channelId)) return json({ error: "Bad channel id" }, 400);
  const { rows } = await db.query(
    `SELECT c.id FROM channels c JOIN server_members sm ON sm.server_id = c.server_id AND sm.user_id = $2 WHERE c.id = $1`,
    [channelId, auth.id]
  );
  if (!rows.length) return json({ error: "No access to this channel" }, 403);
  await db.query(
    `INSERT INTO read_states (user_id, channel_id, last_read_at) VALUES ($1,$2, now())
     ON CONFLICT (user_id, channel_id) DO UPDATE SET last_read_at = now()`,
    [auth.id, channelId]
  );
  return json({ ok: true });
}
