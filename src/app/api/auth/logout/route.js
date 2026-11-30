import { deleteSessionCookie } from "@/lib/session";

export async function POST() {
  try {
    await deleteSessionCookie();
    return Response.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error("POST /api/auth/logout error:", error);
    return Response.json(
      { message: "Gagal menghapus sesi pengguna." },
      { status: 500 }
    );
  }
}
