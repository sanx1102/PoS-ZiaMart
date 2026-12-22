import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { getRekapShiftById } from "@/services/shift.service";

export async function GET(_request, context) {
  const { user, errorResponse } = await requireApiAuth(["KASIR", "OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const data = await getRekapShiftById({
      idShift: id,
      user,
    });
    return Response.json(data, { status: 200 });
  } catch (error) {
    return handleApiError(
      error,
      "Gagal memuat rekap penutupan shift.",
      "GET /api/shift/[id]/rekap"
    );
  }
}
