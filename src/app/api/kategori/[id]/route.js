import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { deleteKategori, updateKategori } from "@/services/kategori.service";

export async function PATCH(request, context) {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const kategori = await updateKategori(id, { nama_kategori: body?.nama_kategori });
    return Response.json(
      { kategori, message: "Nama kategori berhasil diperbarui." },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal memperbarui kategori barang.", "PATCH /api/kategori/[id]");
  }
}

export async function DELETE(_request, context) {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const deleted = await deleteKategori(id);
    return Response.json(
      { kategori: deleted, message: `Kategori "${deleted.nama_kategori}" berhasil dihapus.` },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal menghapus kategori barang.", "DELETE /api/kategori/[id]");
  }
}
