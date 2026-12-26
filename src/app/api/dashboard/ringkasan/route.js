import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { getDashboardRingkasan } from "@/services/laporan.service";

export async function GET() {
  try {
    const { errorResponse } = await requireApiAuth(["OWNER"]);
    if (errorResponse) return errorResponse;

    const data = await getDashboardRingkasan();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return handleApiError(
      error,
      "Gagal memuat ringkasan dashboard toko.",
      "GET /api/dashboard/ringkasan"
    );
  }
}
