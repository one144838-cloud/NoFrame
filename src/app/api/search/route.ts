import { json, requireUser } from "@/lib/api";
import { db } from "@/db";
import { toIsoRequired } from "@/lib/dates";

export async function GET(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const serverId = Number(url.searchParams.get("serverId"));
  if (q.length < 2 || !Number.isFinite(serverId)) return json({ results: [] });

  const { rows: membership } = await db.query(
    "SELECT 1 FROM server_members WHERE server_id = $1 AND user_id = $2",
    [serverId, auth.id]
  );
  if (!membership.length) return json({ error: "Not a member of this server" }, 403);

  const { rows } = await db.query(
    `SELECT m.id, m.content, m.created_at, m.channel_id, c.name AS channel_name,
            u.display_name AS author_name, u.avatar_hue
     FROM messages m
     JOIN channels c ON c.id = m.channel_id
     JOIN users u ON u.id = m.author_id
     WHERE c.server_id = $1 AND m.content ILIKE $2
     ORDER BY m.created_at DESC
     LIMIT 40`,
    [serverId, `%${q.replace(/[%_\\]/g, (ch) => "\\" + ch)}%`]
  );

  return json({
    results: rows.map((r) => ({
      id: r.id,
      content: r.content,
      createdAt: toIsoRequired(r.created_at),
      channelId: r.channel_id,
      channelName: r.channel_name,
      authorName: r.author_name,
      avatarHue: r.avatar_hue,
    })),
  });
}
