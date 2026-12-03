import { verifyPassword, createSession, setSessionCookie } from "@/lib/auth";
import { json } from "@/lib/api";
import { db } from "@/db";

export async function POST(request: Request) {
  let body: { identifier?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid body" }, 400);
  }
  const identifier = (body.identifier ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  if (!identifier || !password) return json({ error: "Enter your email/username and password" }, 400);

  const { rows } = await db.query(
    "SELECT id, password_hash FROM users WHERE email = $1 OR username = $1 LIMIT 1",
    [identifier]
  );
  const user = rows[0];
  if (!user || !verifyPassword(password, user.password_hash)) {
    return json({ error: "Invalid credentials — check and try again" }, 401);
  }
  // Mark user online on login
  await db.query("UPDATE users SET status = 'online' WHERE id = $1 AND status != 'invisible'", [user.id]);
  const token = await createSession(user.id);
  await setSessionCookie(token);
  return json({ ok: true });
}
