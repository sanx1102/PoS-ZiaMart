import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { deleteSupplier, updateSupplier } from "@/services/supplier.service";

export async function PATCH(request, context) {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const supplier = await updateSupplier(id, {
      nama_supplier: body?.nama_supplier,
      no_telp: body?.no_telp,
      alamat: body?.alamat,
      jenis_supplier: body?.jenis_supplier,
    });
    return Response.json(
      { supplier, message: "Data supplier berhasil diperbarui." },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal memperbarui data supplier.", "PATCH /api/supplier/[id]");
  }
}

export async function DELETE(_request, context) {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const deleted = await deleteSupplier(id);
    return Response.json(
      { supplier: deleted, message: `Supplier "${deleted.nama_supplier}" berhasil dihapus.` },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal menghapus data supplier.", "DELETE /api/supplier/[id]");
  }
}
