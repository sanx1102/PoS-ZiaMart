import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { getRingkasanShiftAktif } from "@/services/shift.service";

export async function GET() {
  const { user, errorResponse } = await requireApiAuth(["KASIR", "OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const data = await getRingkasanShiftAktif(user.id_user);
    if (!data) {
      return Response.json({ shift: null, ringkasan: null }, { status: 200 });
    }
    return Response.json(data, { status: 200 });
  } catch (error) {
    return handleApiError(
      error,
      "Gagal memuat informasi shift aktif.",
      "GET /api/shift/aktif"
    );
  }
}
