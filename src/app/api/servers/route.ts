import { json, requireUser } from "@/lib/api";
import { db } from "@/db";
import { servers, serverMembers, channels } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  const { rows } = await db.query<{
    id: number;
    name: string;
    icon_hue: number;
    icon_glyph: string;
    description: string | null;
    role: string;
    member_count: string;
    unread: string;
  }>(
    `SELECT s.id, s.name, s.icon_hue, s.icon_glyph, s.description, sm.role,
            (SELECT COUNT(*) FROM server_members x WHERE x.server_id = s.id)::text AS member_count,
            (SELECT COUNT(*) FROM messages m
               JOIN channels c ON c.id = m.channel_id
               LEFT JOIN read_states rs ON rs.channel_id = c.id AND rs.user_id = $1
              WHERE c.server_id = s.id AND m.author_id <> $1 AND m.created_at > COALESCE(rs.last_read_at, 'epoch'::timestamptz))::text AS unread
     FROM servers s
     JOIN server_members sm ON sm.server_id = s.id AND sm.user_id = $1
     ORDER BY sm.joined_at ASC`,
    [auth.id]
  );

  return json({
    servers: rows.map((r) => ({
      id: r.id,
      name: r.name,
      iconHue: r.icon_hue,
      iconGlyph: r.icon_glyph,
      description: r.description,
      role: r.role,
      memberCount: Number(r.member_count),
      unread: Number(r.unread),
    })),
  });
}

const GLYPHS = ["sparkles", "gamepad", "coffee", "palette", "rocket", "star"];

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  let body: { name?: string; iconGlyph?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid body" }, 400);
  }
  const name = (body.name ?? "").trim();
  if (name.length < 2 || name.length > 48) return json({ error: "Server name must be 2–48 characters" }, 400);
  const iconGlyph = GLYPHS.includes(body.iconGlyph ?? "") ? body.iconGlyph! : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
  const iconHue = Math.floor(Math.random() * 360);

  const server = await db.with((orm) =>
    orm.transaction(async (tx) => {
      const [created] = await tx.insert(servers).values({ name, iconHue, iconGlyph, ownerId: auth.id }).returning();
      await tx.insert(serverMembers).values({ serverId: created.id, userId: auth.id, role: "owner" });
      await tx.insert(channels).values([
        { serverId: created.id, name: "general", type: "text", category: "TEXT CHANNELS", position: 0, topic: "Main hangout for everyone" },
        { serverId: created.id, name: "Lounge", type: "voice", category: "VOICE", position: 0 },
      ]);
      return created;
    }),
  );
  return json({ server: { id: server.id, name: server.name, iconHue, iconGlyph } }, 201);
}
