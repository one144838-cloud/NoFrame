import { json, requireUser } from "@/lib/api";
import { db } from "@/db";

type Params = { params: Promise<{ id: string }> };

const ALLOWED = /^(\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic})*|\p{Regional_Indicator}{2}|\p{Emoji_Presentation})$/u;

export async function POST(request: Request, { params }: Params) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const messageId = Number((await params).id);
  if (!Number.isFinite(messageId)) return json({ error: "Bad message id" }, 400);

  let body: { emoji?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid body" }, 400);
  }
  const emoji = (body.emoji ?? "").trim();
  if (!emoji || emoji.length > 16 || !ALLOWED.test(emoji)) return json({ error: "Invalid emoji" }, 400);

  const { rows: access } = await db.query(
    `SELECT m.id FROM messages m
     JOIN channels c ON c.id = m.channel_id
     JOIN server_members sm ON sm.server_id = c.server_id AND sm.user_id = $2
     WHERE m.id = $1`,
    [messageId, auth.id]
  );
  if (!access.length) return json({ error: "No access to this message" }, 403);

  const { rows: existing } = await db.query(
    "SELECT 1 FROM reactions WHERE message_id = $1 AND user_id = $2 AND emoji = $3",
    [messageId, auth.id, emoji]
  );
  if (existing.length) {
    await db.query("DELETE FROM reactions WHERE message_id = $1 AND user_id = $2 AND emoji = $3", [messageId, auth.id, emoji]);
  } else {
    await db.query(
      "INSERT INTO reactions (message_id, user_id, emoji) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",
      [messageId, auth.id, emoji]
    );
  }

  const { rows: grouped } = await db.query(
    `SELECT emoji, COUNT(*)::int AS count, BOOL_OR(user_id = $2) AS me
     FROM reactions WHERE message_id = $1 GROUP BY emoji ORDER BY count DESC`,
    [messageId, auth.id]
  );
  return json({ reactions: grouped.map((r) => ({ emoji: r.emoji, count: r.count, me: r.me })) });
}
