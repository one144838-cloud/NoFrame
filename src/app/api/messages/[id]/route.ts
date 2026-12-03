import { json, requireUser } from "@/lib/api";
import { db } from "@/db";
import { fetchMessageById } from "@/lib/messages";

type Params = { params: Promise<{ id: string }> };

async function getMessageWithAccess(messageId: number, userId: number) {
  const { rows } = await db.query(
    `SELECT m.id, m.author_id, c.server_id,
            (SELECT role FROM server_members sm WHERE sm.server_id = c.server_id AND sm.user_id = $2) AS my_role
     FROM messages m JOIN channels c ON c.id = m.channel_id WHERE m.id = $1`,
    [messageId, userId]
  );
  return rows[0] ?? null;
}

export async function PATCH(request: Request, { params }: Params) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const messageId = Number((await params).id);
  const row = await getMessageWithAccess(messageId, auth.id);
  if (!row) return json({ error: "Message not found" }, 404);
  if (row.author_id !== auth.id) return json({ error: "You can only edit your own messages" }, 403);

  let body: { content?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid body" }, 400);
  }
  const content = (body.content ?? "").trim();
  if (!content || content.length > 2000) return json({ error: "Content must be 1–2000 chars" }, 400);
  await db.query("UPDATE messages SET content = $1, edited_at = now() WHERE id = $2", [content, messageId]);
  const message = await fetchMessageById(messageId, auth.id);
  return json({ message });
}

export async function DELETE(_request: Request, { params }: Params) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const messageId = Number((await params).id);
  const row = await getMessageWithAccess(messageId, auth.id);
  if (!row) return json({ error: "Message not found" }, 404);
  const isAuthor = row.author_id === auth.id;
  const isAdmin = row.my_role === "owner" || row.my_role === "admin";
  if (!isAuthor && !isAdmin) return json({ error: "Not allowed to delete this message" }, 403);
  await db.query("DELETE FROM messages WHERE id = $1", [messageId]);
  return json({ ok: true });
}
