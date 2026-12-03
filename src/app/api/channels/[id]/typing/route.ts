import { json, requireUser } from "@/lib/api";
import { db } from "@/db";

type Params = { params: Promise<{ id: string }> };

async function hasAccess(channelId: number, userId: number) {
  const { rows } = await db.query(
    `SELECT c.id FROM channels c JOIN server_members sm ON sm.server_id = c.server_id AND sm.user_id = $2 WHERE c.id = $1`,
    [channelId, userId]
  );
  return rows.length > 0;
}

export async function POST(_request: Request, { params }: Params) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const channelId = Number((await params).id);
  if (!Number.isFinite(channelId)) return json({ error: "Bad channel id" }, 400);
  if (!(await hasAccess(channelId, auth.id))) return json({ error: "No access" }, 403);
  await db.query(
    `INSERT INTO typing_states (channel_id, user_id, updated_at) VALUES ($1,$2, now())
     ON CONFLICT (channel_id, user_id) DO UPDATE SET updated_at = now()`,
    [channelId, auth.id]
  );
  return json({ ok: true });
}

export async function GET(_request: Request, { params }: Params) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const channelId = Number((await params).id);
  if (!Number.isFinite(channelId)) return json({ error: "Bad channel id" }, 400);
  if (!(await hasAccess(channelId, auth.id))) return json({ error: "No access" }, 403);
  // Prune stale entries opportunistically
  await db.query("DELETE FROM typing_states WHERE updated_at < now() - interval '10 seconds'");
  const { rows } = await db.query(
    `SELECT u.display_name FROM typing_states ts JOIN users u ON u.id = ts.user_id
     WHERE ts.channel_id = $1 AND ts.user_id <> $2 AND ts.updated_at > now() - interval '8 seconds'`,
    [channelId, auth.id]
  );
  return json({ typers: rows.map((r) => r.display_name as string) });
}
