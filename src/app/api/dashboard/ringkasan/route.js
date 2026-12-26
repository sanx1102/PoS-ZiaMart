import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { getDashboardRingkasan } from "@/services/laporan.service";

export async function GET() {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const data = await getDashboardRingkasan();
    return Response.json(data, { status: 200 });
  } catch (error) {
    return handleApiError(
      error,
      "Gagal memuat ringkasan dashboard toko.",
      "GET /api/dashboard/ringkasan"
    );
  }
}
