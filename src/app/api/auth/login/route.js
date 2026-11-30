import { authenticateUser, AuthError } from "@/services/auth.service";
import { createSessionCookie } from "@/lib/session";

export async function POST(request) {
  try {
    const body = await request.json();
    const user = await authenticateUser(body?.username, body?.password);

    await createSessionCookie(user.id_user, user.role);

    const redirectTo = user.role === "OWNER" ? "/dashboard" : "/pos";
    return Response.json({ user, redirectTo }, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return Response.json({ message: error.message }, { status: error.status });
    }
    if (error instanceof SyntaxError) {
      return Response.json({ message: "Format permintaan tidak valid." }, { status: 400 });
    }
    console.error("POST /api/auth/login error:", error);
    return Response.json(
      { message: "Terjadi gangguan pada server saat memproses login." },
      { status: 500 }
    );
  }
}
