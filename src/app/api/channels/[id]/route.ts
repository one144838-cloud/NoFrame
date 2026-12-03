import { json, requireUser } from "@/lib/api";
import { db } from "@/db";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Params) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const channelId = Number((await params).id);
  if (!Number.isFinite(channelId)) return json({ error: "Bad channel id" }, 400);

  const { rows } = await db.query(
    `SELECT c.server_id, (SELECT role FROM server_members sm WHERE sm.server_id = c.server_id AND sm.user_id = $2) AS my_role
     FROM channels c WHERE c.id = $1`,
    [channelId, auth.id]
  );
  const row = rows[0];
  if (!row) return json({ error: "Channel not found" }, 404);
  if (!row.my_role || row.my_role === "member") return json({ error: "Only admins can delete channels" }, 403);

  // Voice occupants are kicked by the FK cascade; also clear voice states pointing here.
  await db.query("DELETE FROM voice_states WHERE channel_id = $1", [channelId]);
  await db.query("DELETE FROM channels WHERE id = $1", [channelId]);
  return json({ ok: true });
}
