import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { getLaporanKeuangan } from "@/services/laporan.service";

export async function GET(request) {
  try {
    const { errorResponse } = await requireApiAuth(["OWNER"]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const data = await getLaporanKeuangan({
      startDate: searchParams.get("startDate") || "",
      endDate: searchParams.get("endDate") || "",
      preset: searchParams.get("preset") || "hari_ini",
      metode: searchParams.get("metode") || "Semua",
    });
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return handleApiError(
      error,
      "Gagal memuat laporan keuangan dan penjualan.",
      "GET /api/laporan/keuangan"
    );
  }
}
