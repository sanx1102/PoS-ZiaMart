import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { voidTransaksi } from "@/services/transaksi.service";

export async function POST(request, context) {
  const { user, errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const voided = await voidTransaksi({
      idTransaksi: id,
      ownerUser: user,
      password: body?.password,
    });

    return Response.json(
      {
        voided,
        message: `Transaksi ${voided.no_faktur} berhasil dibatalkan dan stok barang telah dikembalikan.`,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(
      error,
      "Gagal membatalkan transaksi.",
      "POST /api/transaksi/[id]/void"
    );
  }
}
