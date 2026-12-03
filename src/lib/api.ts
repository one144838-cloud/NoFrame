import { getSessionUser, type SessionUser } from "@/lib/auth";

export function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      Vary: "Cookie",
    },
  });
}

/** Returns the session user or a 401 Response. Usage: const auth = await requireUser(); if (auth instanceof Response) return auth; */
export async function requireUser(): Promise<SessionUser | Response> {
  const user = await getSessionUser();
  if (!user) return json({ error: "Not authenticated" }, 401);
  return user;
}

export function slugifyChannel(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9\-_]/g, "")
    .replace(/-+/g, "-")
    .slice(0, 64);
}
