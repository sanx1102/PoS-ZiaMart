import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { bukaShift } from "@/services/shift.service";

export async function POST(request) {
  const { user, errorResponse } = await requireApiAuth(["KASIR", "OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const shift = await bukaShift({
      idUser: user.id_user,
      saldoAwal: body?.saldo_awal,
      catatan: body?.catatan,
    });

    return Response.json(
      { shift, message: "Shift kasir berhasil dibuka." },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal membuka shift kasir.", "POST /api/shift/buka");
  }
}
