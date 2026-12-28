import { authenticateUser, AuthError } from "@/services/auth.service";
import { createSessionCookie } from "@/lib/session";
import {
  checkRateLimit,
  getClientIp,
  recordRateLimitFailure,
  resetRateLimit,
} from "@/lib/rate-limit";

const LOGIN_RATE_OPTS = { windowMs: 5 * 60 * 1000, maxAttempts: 10 };

export async function POST(request) {
  let limitKey = "";
  try {
    const body = await request.json();
    const rawUsername = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
    limitKey = `login:${getClientIp(request)}:${rawUsername || "_anon"}`;

    const limitStatus = checkRateLimit(limitKey, LOGIN_RATE_OPTS);
    if (!limitStatus.allowed) {
      return Response.json(
        {
          message: `Terlalu banyak percobaan login. Silakan coba lagi dalam ${limitStatus.retryAfterSeconds} detik.`,
        },
        { status: 429 }
      );
    }

    const { user, passwordHash } = await authenticateUser(body?.username, body?.password);
    resetRateLimit(limitKey);

    await createSessionCookie(user.id_user, user.role, passwordHash);

    const redirectTo = user.role === "OWNER" ? "/dashboard" : "/pos";
    return Response.json({ user, redirectTo }, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.status === 401 && limitKey) {
        recordRateLimitFailure(limitKey, LOGIN_RATE_OPTS);
      }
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
