import { requireApiAuth } from "@/lib/auth";
import { ServiceError, updateKasirAccount } from "@/services/user.service";

export async function PATCH(request, context) {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();

    const user = await updateKasirAccount(id, {
      nama_lengkap: body?.nama_lengkap,
      no_telp: body?.no_telp,
      password: body?.password,
      is_active: body?.is_active,
    });

    return Response.json({ user, message: "Data akun berhasil diperbarui." }, { status: 200 });
  } catch (error) {
    if (error instanceof ServiceError) {
      return Response.json({ message: error.message }, { status: error.status });
    }
    if (error instanceof SyntaxError) {
      return Response.json({ message: "Format permintaan tidak valid." }, { status: 400 });
    }
    console.error("PATCH /api/users/[id] error:", error);
    return Response.json(
      { message: "Gagal memperbarui data akun." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request, context) {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const user = await updateKasirAccount(id, { is_active: false });
    return Response.json(
      { user, message: "Akun kasir berhasil dinonaktifkan." },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof ServiceError) {
      return Response.json({ message: error.message }, { status: error.status });
    }
    console.error("DELETE /api/users/[id] error:", error);
    return Response.json(
      { message: "Gagal menonaktifkan akun kasir." },
      { status: 500 }
    );
  }
}
