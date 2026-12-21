import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { tutupShift } from "@/services/shift.service";

export async function POST(request) {
  const { user, errorResponse } = await requireApiAuth(["KASIR", "OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const result = await tutupShift({
      idShift: body?.id_shift,
      idUser: user.id_user,
      saldoFisik: body?.saldo_fisik,
      catatan: body?.catatan,
    });

    return Response.json(
      {
        ...result,
        message: "Shift kasir berhasil ditutup dan direkonsiliasi.",
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal menutup shift kasir.", "POST /api/shift/tutup");
  }
}
