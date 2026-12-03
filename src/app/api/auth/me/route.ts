import { json, requireUser } from "@/lib/api";

export async function GET() {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  return json({ user: auth });
}
