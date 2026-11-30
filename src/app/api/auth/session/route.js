import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ authenticated: false, user: null }, { status: 401 });
  }
  return Response.json({ authenticated: true, user }, { status: 200 });
}
