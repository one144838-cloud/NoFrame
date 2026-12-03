import { hashPassword, createSession, setSessionCookie } from "@/lib/auth";
import { json } from "@/lib/api";
import { db } from "@/db";
import { users, servers, serverMembers } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function POST(request: Request) {
  let body: { username?: string; displayName?: string; email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid body" }, 400);
  }
  const username = (body.username ?? "").trim().toLowerCase();
  const displayName = (body.displayName ?? "").trim();
  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";

  if (!/^[a-z0-9_.]{2,24}$/.test(username))
    return json({ error: "Username must be 2–24 chars: lowercase letters, numbers, _ ." }, 400);
  if (displayName.length < 1 || displayName.length > 40)
    return json({ error: "Display name is required (max 40 chars)" }, 400);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return json({ error: "Enter a valid email address" }, 400);
  if (password.length < 6) return json({ error: "Password must be at least 6 characters" }, 400);

  const { rows: existing } = await db.query(
    "SELECT id FROM users WHERE email = $1 OR username = $2 LIMIT 1",
    [email, username]
  );
  if (existing.length) return json({ error: "That username or email is already taken" }, 409);

  const avatarHue = Math.floor(Math.random() * 360);
  const user = await db.with((orm) =>
    orm.transaction(async (tx) => {
      const [created] = await tx
        .insert(users)
        .values({ username, displayName, email, passwordHash: hashPassword(password), avatarHue, status: "online" })
        .returning({ id: users.id });

      // Welcome every new member to the public communities.
      const publicServers = await tx.select({ id: servers.id }).from(servers).where(eq(servers.name, "The Cozy Café"));
      const [neb] = await tx.select({ id: servers.id }).from(servers).where(eq(servers.name, "Nebula HQ"));
      for (const s of [...publicServers, ...(neb ? [neb] : [])]) {
        await tx.insert(serverMembers).values({ serverId: s.id, userId: created.id, role: "member" }).onConflictDoNothing();
      }
      return created;
    }),
  );

  const token = await createSession(user.id);
  await setSessionCookie(token);
  return json({ ok: true }, 201);
}
