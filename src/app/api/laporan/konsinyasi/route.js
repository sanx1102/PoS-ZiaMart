import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { getLaporanKonsinyasi } from "@/services/laporan.service";

export async function GET(request) {
  try {
    const { errorResponse } = await requireApiAuth(["OWNER"]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const data = await getLaporanKonsinyasi({
      startDate: searchParams.get("startDate") || "",
      endDate: searchParams.get("endDate") || "",
      preset: searchParams.get("preset") || "hari_ini",
      idSupplier: searchParams.get("id_supplier") || "",
    });
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return handleApiError(
      error,
      "Gagal memuat laporan bagi hasil konsinyasi.",
      "GET /api/laporan/konsinyasi"
    );
  }
}
