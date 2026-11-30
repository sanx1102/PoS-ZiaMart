import { requireApiAuth } from "@/lib/auth";
import { createKasirAccount, listUsers, ServiceError } from "@/services/user.service";

export async function GET(request) {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const data = await listUsers({ search });
    return Response.json(data, { status: 200 });
  } catch (error) {
    console.error("GET /api/users error:", error);
    return Response.json(
      { message: "Gagal memuat daftar akun pengguna." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const user = await createKasirAccount({
      nama_lengkap: body?.nama_lengkap,
      no_telp: body?.no_telp,
      username: body?.username,
      password: body?.password,
    });
    return Response.json({ user, message: "Akun kasir berhasil ditambahkan." }, { status: 201 });
  } catch (error) {
    if (error instanceof ServiceError) {
      return Response.json({ message: error.message }, { status: error.status });
    }
    if (error instanceof SyntaxError) {
      return Response.json({ message: "Format permintaan tidak valid." }, { status: 400 });
    }
    console.error("POST /api/users error:", error);
    return Response.json(
      { message: "Gagal menyimpan akun kasir baru." },
      { status: 500 }
    );
  }
}
