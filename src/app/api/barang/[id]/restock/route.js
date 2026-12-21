import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { restockBarang } from "@/services/barang.service";

export async function POST(request, context) {
  const { user, errorResponse } = await requireApiAuth(["OWNER", "KASIR"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const qtyMasuk = body?.qtyMasuk ?? body?.qty_masuk ?? body?.qty;
    const barang = await restockBarang(
      id,
      { qtyMasuk },
      { includeHargaModal: user.role === "OWNER" }
    );
    return Response.json(
      {
        barang,
        message: `Stok "${barang.nama_barang}" berhasil ditambah. Stok saat ini: ${barang.stok} ${barang.satuan}.`,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(
      error,
      "Gagal memproses penambahan stok masuk.",
      "POST /api/barang/[id]/restock"
    );
  }
}
