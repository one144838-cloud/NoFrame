import { json, requireUser } from "@/lib/api";
import { db } from "@/db";
import { toIsoRequired } from "@/lib/dates";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const serverId = Number((await params).id);
  if (!Number.isFinite(serverId)) return json({ error: "Bad server id" }, 400);

  const { rows: membership } = await db.query(
    "SELECT role FROM server_members WHERE server_id = $1 AND user_id = $2",
    [serverId, auth.id]
  );
  if (!membership.length) return json({ error: "Not a member of this server" }, 403);
  const myRole = membership[0].role as string;

  const { rows: serverRows } = await db.query(
    "SELECT id, name, description, icon_hue, icon_glyph, owner_id, created_at FROM servers WHERE id = $1",
    [serverId]
  );
  const server = serverRows[0];
  if (!server) return json({ error: "Server not found" }, 404);

  const { rows: channelRows } = await db.query(
    `SELECT c.id, c.name, c.type, c.category, c.topic, c.position,
            (SELECT COUNT(*) FROM messages m
               LEFT JOIN read_states rs ON rs.channel_id = c.id AND rs.user_id = $2
              WHERE m.channel_id = c.id AND m.author_id <> $2
                AND m.created_at > COALESCE(rs.last_read_at, 'epoch'::timestamptz))::int AS unread
     FROM channels c WHERE c.server_id = $1 ORDER BY c.position ASC, c.id ASC`,
    [serverId, auth.id]
  );

  const { rows: memberRows } = await db.query(
    `SELECT u.id, u.username, u.display_name, u.avatar_hue, u.status, u.custom_status, u.bio,
            sm.role, sm.nickname, sm.joined_at,
            vs.channel_id AS voice_channel_id, vs.muted AS voice_muted, vs.deafened AS voice_deafened
     FROM server_members sm
     JOIN users u ON u.id = sm.user_id
     LEFT JOIN voice_states vs ON vs.user_id = u.id
     WHERE sm.server_id = $1`,
    [serverId]
  );

  return json({
    server: {
      id: server.id,
      name: server.name,
      description: server.description,
      iconHue: server.icon_hue,
      iconGlyph: server.icon_glyph,
      ownerId: server.owner_id,
      myRole,
      createdAt: toIsoRequired(server.created_at),
    },
    channels: channelRows.map((c) => ({
      id: c.id,
      name: c.name,
      type: c.type as "text" | "voice",
      category: c.category,
      topic: c.topic,
      position: c.position,
      unread: c.unread as number,
    })),
    members: memberRows.map((m) => ({
      id: m.id,
      username: m.username,
      displayName: m.display_name,
      avatarHue: m.avatar_hue,
      status: m.status,
      customStatus: m.custom_status,
      bio: m.bio,
      role: m.role as "owner" | "admin" | "member",
      nickname: m.nickname,
      joinedAt: toIsoRequired(m.joined_at),
      voiceChannelId: m.voice_channel_id,
      voiceMuted: m.voice_muted ?? false,
      voiceDeafened: m.voice_deafened ?? false,
    })),
  });
}

export async function PATCH(request: Request, { params }: Params) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const serverId = Number((await params).id);
  const { rows: membership } = await db.query(
    "SELECT role FROM server_members WHERE server_id = $1 AND user_id = $2",
    [serverId, auth.id]
  );
  if (!membership.length) return json({ error: "Not a member" }, 403);
  if (membership[0].role === "member") return json({ error: "Only admins can edit server settings" }, 403);

  let body: { name?: string; description?: string | null; iconHue?: number; iconGlyph?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid body" }, 400);
  }
  const fields: string[] = [];
  const values: unknown[] = [];
  if (typeof body.name === "string") {
    const name = body.name.trim();
    if (name.length < 2 || name.length > 48) return json({ error: "Name must be 2–48 characters" }, 400);
    values.push(name);
    fields.push(`name = $${values.length}`);
  }
  if (typeof body.description === "string" || body.description === null) {
    values.push(body.description?.slice(0, 200) ?? null);
    fields.push(`description = $${values.length}`);
  }
  if (typeof body.iconHue === "number" && Number.isFinite(body.iconHue)) {
    values.push(Math.max(0, Math.min(359, Math.floor(body.iconHue))));
    fields.push(`icon_hue = $${values.length}`);
  }
  if (typeof body.iconGlyph === "string" && body.iconGlyph.length <= 24) {
    values.push(body.iconGlyph);
    fields.push(`icon_glyph = $${values.length}`);
  }
  if (!fields.length) return json({ error: "Nothing to update" }, 400);
  values.push(serverId);
  await db.query(`UPDATE servers SET ${fields.join(", ")} WHERE id = $${values.length}`, values);
  return json({ ok: true });
}
