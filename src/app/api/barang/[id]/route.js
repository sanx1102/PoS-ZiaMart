import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { softDeleteBarang, updateBarang } from "@/services/barang.service";

export async function PATCH(request, context) {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const barang = await updateBarang(id, {
      barcode: body?.barcode,
      nama_barang: body?.nama_barang,
      id_kategori: body?.id_kategori,
      id_supplier: body?.id_supplier,
      satuan: body?.satuan,
      harga_modal: body?.harga_modal,
      harga_jual: body?.harga_jual,
      stok: body?.stok,
      stok_minimum: body?.stok_minimum,
      tanggal_kadaluarsa: body?.tanggal_kadaluarsa,
    });
    return Response.json(
      { barang, message: `Data barang "${barang.nama_barang}" berhasil diperbarui.` },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal memperbarui data barang.", "PATCH /api/barang/[id]");
  }
}

export async function DELETE(_request, context) {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const deleted = await softDeleteBarang(id);
    return Response.json(
      { barang: deleted, message: `Barang "${deleted.nama_barang}" berhasil dinonaktifkan.` },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal menonaktifkan data barang.", "DELETE /api/barang/[id]");
  }
}
