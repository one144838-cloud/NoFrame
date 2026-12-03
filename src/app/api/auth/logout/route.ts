import { cookies } from "next/headers";
import { destroySession, SESSION_COOKIE, clearSessionCookie } from "@/lib/auth";
import { json } from "@/lib/api";

export async function POST() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await destroySession(token);
  await clearSessionCookie();
  return json({ ok: true });
}
