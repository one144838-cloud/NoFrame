import { db } from "@/db";
import { toIso, toIsoRequired } from "@/lib/dates";

export type ClientMessage = {
  id: number;
  channelId: number;
  content: string;
  createdAt: string;
  editedAt: string | null;
  replyToId: number | null;
  replyTo: { id: number; authorName: string; content: string } | null;
  author: { id: number; username: string; displayName: string; avatarHue: number };
  reactions: { emoji: string; count: number; me: boolean }[];
};

type Row = {
  id: number;
  channel_id: number;
  content: string;
  created_at: string;
  edited_at: string | null;
  reply_to_id: number | null;
  author_id: number;
  username: string;
  display_name: string;
  avatar_hue: number;
};

/** Fetch latest `limit` messages for a channel in ascending order, with author, reactions and reply previews. */
export async function fetchChannelMessages(
  channelId: number,
  viewerId: number,
  limit = 50,
  beforeId?: number
): Promise<ClientMessage[]> {
  const params: unknown[] = [channelId];
  let where = "m.channel_id = $1";
  if (beforeId) {
    params.push(beforeId);
    where += " AND m.id < $2";
  }
  params.push(limit);
  const { rows } = await db.query<Row>(
    `SELECT m.id, m.channel_id, m.content, m.created_at, m.edited_at, m.reply_to_id,
            u.id AS author_id, u.username, u.display_name, u.avatar_hue
     FROM messages m JOIN users u ON u.id = m.author_id
     WHERE ${where}
     ORDER BY m.created_at DESC, m.id DESC
     LIMIT $${params.length}`,
    params
  );
  const ordered = rows.reverse();
  return hydrateMessages(ordered, viewerId);
}

export async function hydrateMessages(rows: Row[], viewerId: number): Promise<ClientMessage[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);

  const { rows: reactionRows } = await db.query<{
    message_id: number;
    emoji: string;
    count: string;
    me: boolean;
  }>(
    `SELECT message_id, emoji, COUNT(*)::text AS count, BOOL_OR(user_id = $2) AS me
     FROM reactions WHERE message_id = ANY($1::int[]) GROUP BY message_id, emoji`,
    [ids, viewerId]
  );
  const reactionsByMessage = new Map<number, { emoji: string; count: number; me: boolean }[]>();
  for (const r of reactionRows) {
    const list = reactionsByMessage.get(r.message_id) ?? [];
    list.push({ emoji: r.emoji, count: Number(r.count), me: r.me });
    reactionsByMessage.set(r.message_id, list);
  }

  const replyIds = [...new Set(rows.map((r) => r.reply_to_id).filter((v): v is number => v != null))];
  const replyMap = new Map<number, { id: number; authorName: string; content: string }>();
  if (replyIds.length) {
    const { rows: replyRows } = await db.query<{
      id: number;
      content: string;
      display_name: string;
    }>(
      `SELECT m.id, m.content, u.display_name FROM messages m JOIN users u ON u.id = m.author_id WHERE m.id = ANY($1::int[])`,
      [replyIds]
    );
    for (const r of replyRows) {
      replyMap.set(r.id, {
        id: r.id,
        authorName: r.display_name,
        content: r.content.length > 140 ? r.content.slice(0, 140) + "…" : r.content,
      });
    }
  }

  return rows.map((r) => ({
    id: r.id,
    channelId: r.channel_id,
    content: r.content,
    createdAt: toIsoRequired(r.created_at),
    editedAt: toIso(r.edited_at),
    replyToId: r.reply_to_id,
    replyTo: r.reply_to_id ? replyMap.get(r.reply_to_id) ?? { id: r.reply_to_id, authorName: "Unknown", content: "message unavailable" } : null,
    author: {
      id: r.author_id,
      username: r.username,
      displayName: r.display_name,
      avatarHue: r.avatar_hue,
    },
    reactions: (reactionsByMessage.get(r.id) ?? []).sort((a, b) => b.count - a.count),
  }));
}

export async function fetchMessageById(id: number, viewerId: number): Promise<ClientMessage | null> {
  const { rows } = await db.query<Row>(
    `SELECT m.id, m.channel_id, m.content, m.created_at, m.edited_at, m.reply_to_id,
            u.id AS author_id, u.username, u.display_name, u.avatar_hue
     FROM messages m JOIN users u ON u.id = m.author_id WHERE m.id = $1`,
    [id]
  );
  if (!rows.length) return null;
  const [m] = await hydrateMessages(rows, viewerId);
  return m;
}
