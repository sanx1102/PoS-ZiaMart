import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { exportLaporanCsv } from "@/services/laporan.service";

export async function GET(request) {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const { filename, content } = await exportLaporanCsv({
      type: searchParams.get("type") || "keuangan",
      startDate: searchParams.get("startDate") || "",
      endDate: searchParams.get("endDate") || "",
      preset: searchParams.get("preset") || "hari_ini",
      metode: searchParams.get("metode") || "Semua",
      idSupplier: searchParams.get("id_supplier") || "",
    });

    return new Response(content, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error, "Gagal mengekspor laporan CSV.", "GET /api/laporan/export");
  }
}
