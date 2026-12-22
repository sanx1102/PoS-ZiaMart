import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { scanBarangByBarcode } from "@/services/barang.service";

export async function GET(request) {
  const { user, errorResponse } = await requireApiAuth(["KASIR", "OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get("code") || "";
    const barang = await scanBarangByBarcode(code, {
      includeHargaModal: user.role === "OWNER",
    });
    return Response.json({ barang }, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Gagal memindai kode barcode barang.", "GET /api/barang/scan");
  }
}
