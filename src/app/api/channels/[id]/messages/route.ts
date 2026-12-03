import { json, requireUser } from "@/lib/api";
import { db } from "@/db";
import { fetchChannelMessages, fetchMessageById } from "@/lib/messages";

type Params = { params: Promise<{ id: string }> };

async function getChannelAccess(channelId: number, userId: number) {
  const { rows } = await db.query(
    `SELECT c.id, c.type, c.name, c.server_id, sm.role
     FROM channels c JOIN server_members sm ON sm.server_id = c.server_id AND sm.user_id = $2
     WHERE c.id = $1`,
    [channelId, userId]
  );
  return rows[0] ?? null;
}

export async function GET(request: Request, { params }: Params) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const channelId = Number((await params).id);
  if (!Number.isFinite(channelId)) return json({ error: "Bad channel id" }, 400);
  const access = await getChannelAccess(channelId, auth.id);
  if (!access) return json({ error: "No access to this channel" }, 403);

  const url = new URL(request.url);
  const before = url.searchParams.get("before");
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? "60")));
  const messages = await fetchChannelMessages(channelId, auth.id, limit, before ? Number(before) : undefined);
  return json({ messages });
}

export async function POST(request: Request, { params }: Params) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const channelId = Number((await params).id);
  if (!Number.isFinite(channelId)) return json({ error: "Bad channel id" }, 400);
  const access = await getChannelAccess(channelId, auth.id);
  if (!access) return json({ error: "No access to this channel" }, 403);
  if (access.type !== "text") return json({ error: "Cannot post to a voice channel" }, 400);

  let body: { content?: string; replyToId?: number | null };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid body" }, 400);
  }
  const content = (body.content ?? "").trim();
  if (!content) return json({ error: "Message cannot be empty" }, 400);
  if (content.length > 2000) return json({ error: "Message too long (2000 char max)" }, 400);
  const replyToId = typeof body.replyToId === "number" ? body.replyToId : null;

  const { rows } = await db.query(
    "INSERT INTO messages (channel_id, author_id, content, reply_to_id) VALUES ($1,$2,$3,$4) RETURNING id",
    [channelId, auth.id, content, replyToId]
  );
  // Clear own typing ping & mark channel read for the author
  await db.query("DELETE FROM typing_states WHERE channel_id = $1 AND user_id = $2", [channelId, auth.id]);
  await db.query(
    `INSERT INTO read_states (user_id, channel_id, last_read_at) VALUES ($1,$2, now())
     ON CONFLICT (user_id, channel_id) DO UPDATE SET last_read_at = now()`,
    [auth.id, channelId]
  );
  const message = await fetchMessageById(rows[0].id, auth.id);
  return json({ message }, 201);
}
