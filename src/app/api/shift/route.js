import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { listRiwayatShift } from "@/services/shift.service";

export async function GET(request) {
  try {
    const { errorResponse } = await requireApiAuth(["OWNER"]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const data = await listRiwayatShift({
      status: searchParams.get("status") || "ALL",
      limit: searchParams.get("limit") || "25",
    });
    return Response.json(data, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Gagal memuat riwayat shift kasir.", "GET /api/shift");
  }
}
